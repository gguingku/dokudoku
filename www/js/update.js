// 새 버전 안내 카드. 안드로이드 앱(UpdateNotice.java)이 구글 플레이에서 확인한 결과를 받아 보여 준다. 웹에서는 아무 일도 하지 않는다.
// 켠 뒤 게임판이 나왔을 때 하루에 한 번만 나오고, 판을 풀고 있을 때는 끼어들지 않는다. 설정 창의 단추로는 언제든 받을 수 있다.
const KEY = 'dokudoku_update_notice'; // 마지막으로 안내한 "버전 코드:날짜"
const TEXT = {
  ko: {
    title: '새 버전이 나왔어요!', body: '더 좋아진 도쿠도쿠로 업데이트해 보세요.<br>지금까지의 기록은 그대로 남아요.', go: '지금 업데이트', later: '나중에',
    readyTitle: '새 버전 준비 끝!', readyBody: '게임을 다시 켜면 새 버전이 시작돼요.<br>지금까지의 기록은 그대로 남아요.', restart: '다시 시작하기',
    loading: '새 버전을 받고 있어요. 계속 즐기셔도 돼요!', failed: '새 버전을 받지 못했어요. 설정에서 다시 해 볼 수 있어요.',
    menu: '새 버전으로 업데이트', menuLoading: '새 버전 받는 중…', menuReady: '다시 시작해 업데이트 끝내기',
  },
  en: {
    title: 'A new version is here!', body: 'Update to enjoy a better DokuDoku.<br>Your progress will be kept.', go: 'Update now', later: 'Later',
    readyTitle: 'Update ready!', readyBody: 'Restart the game to finish updating.<br>Your progress will be kept.', restart: 'Restart now',
    loading: 'Downloading the update. Keep playing!', failed: 'The update could not be downloaded. Try again in Settings.',
    menu: 'Update to the new version', menuLoading: 'Downloading the update…', menuReady: 'Restart to finish updating',
  },
};

export const UpdateMixin = {
  initUpdate() {
    this.update = { state: 'none', code: '0' };
    if (!window.AndroidUpdate) return;
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'updateModal';
    m.innerHTML = '<div class="modal-card"><div class="update-acorn" aria-hidden="true"></div><h2></h2><p></p><div class="modal-actions"><button type="button" class="btn-wood-primary" id="btnUpdateGo"></button><button type="button" class="btn-wood-secondary" id="btnUpdateLater"></button></div></div>';
    document.getElementById('gameStage').appendChild(m); this.el.updateModal = m;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-wood-primary'; b.id = 'btnUpdateMenu';
    document.getElementById('btnToggleSound').before(b);
    document.getElementById('btnUpdateGo').addEventListener('click', () => { this.closeUpdate(); this.runUpdate(); });
    document.getElementById('btnUpdateLater').addEventListener('click', () => { this.audio.playButtonClick(); this.closeUpdate(); });
    b.addEventListener('click', () => this.runUpdate());
    window.__onAppUpdate = () => this.onUpdateState();
    this.onUpdateState();
  },

  onUpdateState() {
    const before = this.update.state;
    const [state, code] = String(window.AndroidUpdate.state()).split(':');
    if (state === before && code === this.update.code) return;
    this.update = { state, code };
    if (state === 'downloading') this.showToast(this.ut('loading'));
    if (state === 'failed' && before === 'downloading') this.showToast(this.ut('failed'), true);
    if (state !== 'available' && state !== 'ready') this.closeUpdate();
    this.renderUpdate();
    clearInterval(this.updateTimer);
    if (state === 'ready' || (state === 'available' && !this.updateSeen())) {
      this.updateTimer = setInterval(() => this.offerUpdate(), 500);
    }
  },

  updateMark() { return `${this.update.code}:${new Date().toDateString()}`; },
  updateSeen() { try { return localStorage.getItem(KEY) === this.updateMark(); } catch { return false; } },

  // 새 판이 막 열렸고 다른 창이 없을 때만 보여 준다. 켜자마자 나오는 오늘의 퍼즐 초대는 이 카드 다음으로 미룬다
  offerUpdate() {
    const e = this.engine; const invite = this.el.dailyInviteModal;
    if (document.hidden || this.tutorialMode || this.speedMode || e.cleared || e.gameOver || e.history.length) return;
    if (document.getElementById('intro')) return;
    if ([...document.querySelectorAll('.modal.open, .hint-spotlight.open, .win-film')].some((n) => n !== invite)) return;
    clearInterval(this.updateTimer);
    this.inviteAfterUpdate = invite.classList.contains('open'); invite.classList.remove('open');
    if (this.update.state === 'available') { try { localStorage.setItem(KEY, this.updateMark()); } catch { /* 다음에 켤 때 다시 안내 */ } }
    this.renderUpdate();
    this.el.updateModal.classList.add('open');
  },

  closeUpdate() {
    this.el.updateModal.classList.remove('open');
    if (this.inviteAfterUpdate) { this.inviteAfterUpdate = false; this.el.dailyInviteModal.classList.add('open'); }
  },

  runUpdate() {
    this.audio.playButtonClick();
    if (this.update.state === 'ready') { this.saveProgress(); window.AndroidUpdate.install(); } else window.AndroidUpdate.start();
  },

  ut(key) { return TEXT[this.lang === 'ko' ? 'ko' : 'en'][key]; },

  renderUpdate() {
    const m = this.el.updateModal; if (!m) return;
    const s = this.update.state; const ready = s === 'ready'; const menu = document.getElementById('btnUpdateMenu');
    m.querySelector('h2').textContent = this.ut(ready ? 'readyTitle' : 'title');
    m.querySelector('p').innerHTML = this.ut(ready ? 'readyBody' : 'body');
    document.getElementById('btnUpdateGo').textContent = this.ut(ready ? 'restart' : 'go');
    document.getElementById('btnUpdateLater').textContent = this.ut('later');
    menu.style.display = s === 'none' ? 'none' : ''; menu.disabled = s === 'downloading';
    menu.textContent = this.ut(ready ? 'menuReady' : s === 'downloading' ? 'menuLoading' : 'menu');
  },
};
