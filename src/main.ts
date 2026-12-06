import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

import { CHEER_MESSAGES, DEFAULT_PLAYER_NAMES, EVENT_INFO } from './data/event';
import { getSpotById, resolveSpotFromInput, SPOTS, type SpotId } from './data/spots';
import { createScannerController } from './features/scanner';
import { buildKaeruStampSvg, getMascotAssetForProgress } from './features/stamps';
import { buildCityVenuesMapSvg, buildDaisenParkMapSvg } from './features/venueMap';
import {
  countPlayerStamps,
  createBlankStamps,
  createInitialState,
  createNewPlayer,
  getCurrentPlayer,
  hydrateState,
  loadFromIdb,
  loadStateSync,
  persistState,
  redeemCurrentPlayer,
  stampSpot,
  type AppTab,
  type PrizeStatusMode,
  type StampRecord
} from './store/rallyStore';
import { escapeHtml, formatTimeHM, launchConfetti, playStampChime } from './utils/effects';

const STAFF_PASSCODES = ['0228', 'kaeru15'];

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const state = createInitialState(prefersReducedMotion);
let toastTimer: number | null = null;

function showToast(msg: string): void {
  const bar = document.getElementById('toastBar');
  if (!bar) return;
  bar.textContent = msg;
  bar.classList.add('is-visible');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => bar.classList.remove('is-visible'), 3200);
}

function closeModal(id: string): void {
  if (id === 'scannerModal') scanner.stop();
  document.getElementById(id)?.classList.remove('is-open');
}

function renderHeader(): void {
  document.body.classList.toggle('furigana-off', !state.furigana);
  const fBtn = document.getElementById('btnToggleFurigana');
  const fLbl = document.getElementById('furiganaBtnLabel');
  if (fBtn) fBtn.setAttribute('aria-pressed', String(state.furigana));
  if (fLbl) fLbl.textContent = state.furigana ? 'ふりがな ON' : 'ふりがな OFF';

  const player = getCurrentPlayer(state);
  const nameEl = document.getElementById('headerPlayerName');
  const avatarEl = document.getElementById('headerPlayerAvatar') as HTMLImageElement | null;
  if (nameEl) nameEl.textContent = player.name;
  if (avatarEl) avatarEl.style.backgroundColor = player.color;

  const motionLbl = document.getElementById('labelMotionState');
  const soundLbl = document.getElementById('labelSoundState');
  if (motionLbl) motionLbl.textContent = state.motionEnabled ? 'ON' : 'OFF';
  if (soundLbl) soundLbl.textContent = state.soundEnabled ? 'ON' : 'OFF';
}

function renderNavigationAndCta(): void {
  const player = getCurrentPlayer(state);
  const count = countPlayerStamps(player);
  const isComplete = count >= SPOTS.length;

  document.querySelectorAll<HTMLButtonElement>('.nav-item-btn').forEach((btn) => {
    btn.setAttribute('aria-selected', String(btn.getAttribute('data-tab') === state.activeTab));
  });

  (['rally', 'map', 'voucher'] as AppTab[]).forEach((t) => {
    document.getElementById(`panel-${t}`)?.classList.toggle('is-active', state.activeTab === t);
  });

  const navBadge = document.getElementById('navVoucherBadge');
  if (navBadge) {
    navBadge.style.display = isComplete && !player.redeemed ? 'inline-flex' : 'none';
  }

  const ctaBtn = document.getElementById('btnPrimaryCta');
  const ctaLabel = document.getElementById('primaryCtaLabel');
  if (ctaBtn && ctaLabel) {
    if (isComplete && !player.redeemed && state.activeTab !== 'voucher') {
      ctaLabel.textContent = '景品引換証をひらく';
      ctaBtn.className = 'dads-btn dads-btn-primary';
    } else {
      ctaLabel.textContent = 'QRコードをよみとる';
      ctaBtn.className = 'dads-btn dads-btn-vermilion';
    }
  }
}

function renderHeroProgress(): void {
  const player = getCurrentPlayer(state);
  const count = countPlayerStamps(player);
  const safeName = escapeHtml(player.name);

  const img = document.getElementById('mascotDisplayImg') as HTMLImageElement | null;
  if (img) {
    const src = getMascotAssetForProgress(count, state.motionEnabled);
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  }

  const countEl = document.getElementById('stampCountText');
  if (countEl) countEl.textContent = String(count);

  document.querySelectorAll('#progressSegments .progress-seg').forEach((seg, idx) => {
    seg.classList.toggle('is-filled', idx < count);
  });

  const speech = document.getElementById('mascotSpeechText');
  if (speech) {
    if (player.redeemed) {
      speech.innerHTML = `<strong>${safeName}</strong>、景品ゲットおめでとうケロ！最後の総踊りも楽しもう！`;
    } else if (count === 0) {
      speech.innerHTML = `<strong>${safeName}</strong>、4つのスポットはどこからスタートしてもOKケロ！`;
    } else if (count === 1) {
      speech.innerHTML = `やったね<strong>${safeName}</strong>！1つ目ゲットケロ！あと3ヶ所まわろう！`;
    } else if (count === 2) {
      speech.innerHTML = 'ナイス！半分あつまったケロ！縁日やキッチンカーも楽しんでね！';
    } else if (count === 3) {
      speech.innerHTML = '<strong>リーチ！あと1つ</strong>でコンプリートケロ！景品までもう少し！';
    } else {
      speech.innerHTML = '<strong>4つコンプリートおめでとうケロ！</strong>よさこいブースで引換証を見せてね！';
    }
  }

  const badge = document.getElementById('prizeBadgePill');
  const stripText = document.getElementById('prizeStripText');
  if (badge && stripText) {
    if (state.prizeStatus === 'first10') {
      badge.textContent = '先着10名';
      stripText.innerHTML = 'お菓子詰め合わせ／<span style="white-space:nowrap;">うまい棒2本！</span>';
    } else if (state.prizeStatus === 'few_left') {
      badge.textContent = '残りわずか';
      stripText.innerHTML = '先着まもなく終了・以降<span style="white-space:nowrap;">うまい棒2本！</span>';
    } else if (state.prizeStatus === 'umaibo') {
      badge.textContent = '参加賞配布中';
      stripText.textContent = '4つ集めると「うまい棒2本」プレゼント！';
    } else {
      badge.textContent = '配布終了';
      stripText.textContent = '景品配布は終了・記念スタンプ集め開催中！';
    }
  }

  const celSlot = document.getElementById('completeCelebrationSlot');
  if (celSlot) {
    if (count >= SPOTS.length) {
      const base = import.meta.env.BASE_URL || './';
      celSlot.style.display = 'block';
      celSlot.innerHTML = `
        <div class="celebration-banner" style="background-image:url('${base}assets/celebration-bg.webp');">
          <div class="celebration-inner">
            <img src="${base}assets/frog-award.webp" alt="" width="62" height="62" style="flex-shrink:0;">
            <div style="min-width:0; flex:1;">
              <div style="font-family:var(--font-heading); font-size:0.98rem; font-weight:900; color:var(--color-accent-vermilion);">
                ${player.redeemed ? 'コンプリート＆引換済み！' : '4スポット完全制覇おめでとう！'}
              </div>
              <div style="font-size:0.8rem; font-weight:700; margin-top:2px;">
                ${player.redeemed ? 'ご参加ありがとうございました！' : 'よさこいブースで引換証を見せて景品をもらおう！'}
              </div>
            </div>
          </div>
        </div>`;
    } else {
      celSlot.style.display = 'none';
      celSlot.innerHTML = '';
    }
  }
}

function renderStampGrid(): void {
  const player = getCurrentPlayer(state);
  const grid = document.getElementById('stampGrid');
  if (!grid) return;

  grid.innerHTML = SPOTS.map((sp) => {
    const rec = player.stamps[sp.id];
    const isStamped = Boolean(rec);
    const animateThis = isStamped && state.lastStampedSpotId === sp.id && state.motionEnabled;

    return `
      <button type="button" class="stamp-cell${isStamped ? ' is-stamped' : ''}" data-spot-card="${sp.id}">
        <div class="cell-top">
          <span class="spot-num-pill">SPOT ${sp.num}</span>
          <span class="spot-status-tag">${isStamped ? 'GET!' : '未'}</span>
        </div>
        <div class="seal-stage">
          ${
            isStamped
              ? buildKaeruStampSvg(sp, animateThis)
              : `<div class="uncollected-box">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                    <rect x="3" y="14" width="7" height="7"/><path d="M14 14h7v7h-7z"/>
                  </svg>
                  <span class="uncollected-text">QRをよむ</span>
                </div>`
          }
        </div>
        <div class="cell-bottom">
          <span class="spot-name has-ruby">${sp.nameHtml}</span>
          <span class="cell-arrow" aria-hidden="true">▶</span>
        </div>
      </button>`;
  }).join('');

  state.lastStampedSpotId = null;

  grid.querySelectorAll<HTMLButtonElement>('[data-spot-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-spot-card') as SpotId | null;
      if (id) openSpotDetailModal(id, false);
    });
  });
}

function renderMaps(): void {
  const player = getCurrentPlayer(state);
  const parkSlot = document.getElementById('parkMapSvgSlot');
  const citySlot = document.getElementById('cityMapSvgSlot');

  if (parkSlot) {
    parkSlot.innerHTML = buildDaisenParkMapSvg(player.stamps);
    parkSlot.querySelectorAll<SVGGElement>('[data-map-spot]').forEach((pin) => {
      pin.addEventListener('click', () => {
        const id = pin.getAttribute('data-map-spot') as SpotId | null;
        if (id) openSpotDetailModal(id, false);
      });
      pin.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const id = pin.getAttribute('data-map-spot') as SpotId | null;
          if (id) openSpotDetailModal(id, false);
        }
      });
    });
  }

  if (citySlot && !citySlot.innerHTML.trim()) {
    citySlot.innerHTML = buildCityVenuesMapSvg();
  }

  const parkDiv = document.getElementById('parkMapContainer');
  const cityDiv = document.getElementById('cityMapContainer');
  const btnPark = document.getElementById('btnShowParkMap');
  const btnCity = document.getElementById('btnShowCityMap');

  if (parkDiv && cityDiv) {
    parkDiv.style.display = state.activeMapMode === 'park' ? 'block' : 'none';
    cityDiv.style.display = state.activeMapMode === 'city' ? 'block' : 'none';
  }
  if (btnPark && btnCity) {
    btnPark.classList.toggle('is-selected', state.activeMapMode === 'park');
    btnCity.classList.toggle('is-selected', state.activeMapMode === 'city');
  }
}

function renderVoucher(): void {
  const player = getCurrentPlayer(state);
  const count = countPlayerStamps(player);
  const safeName = escapeHtml(player.name);
  const card = document.getElementById('voucherCard');
  const pill = document.getElementById('voucherStatusPill');
  const body = document.getElementById('voucherBodyContent');
  if (!card || !pill || !body) return;

  if (count < SPOTS.length) {
    card.classList.add('is-locked');
    pill.textContent = `あと${SPOTS.length - count}個`;
    body.innerHTML = `
      <p style="margin:0 0 12px; font-size:0.9rem; font-weight:700;">
        あと<strong>${SPOTS.length - count}つ</strong>スタンプを集めると、<strong>${safeName}</strong>さん用の景品引換証が表示されます！
      </p>
      <button type="button" id="btnVoucherBackToRally" class="dads-btn dads-btn-outline">
        <span>スタンプ帳にもどる</span>
      </button>`;
    document.getElementById('btnVoucherBackToRally')?.addEventListener('click', () => {
      state.activeTab = 'rally';
      renderAll();
    });
    return;
  }

  card.classList.remove('is-locked');

  if (player.redeemed) {
    pill.textContent = '引換済';
    const prizeLabel =
      player.redeemed.prizeType === 'umaibo'
        ? EVENT_INFO.prize.secondPrizeName
        : EVENT_INFO.prize.firstPrizeName;
    body.innerHTML = `
      <div style="border:3px double var(--color-accent-vermilion); background:var(--color-accent-vermilion-subtle); color:var(--color-accent-vermilion); padding:14px; border-radius:8px; text-align:center;">
        <div style="font-family:var(--font-heading); font-size:1.12rem; font-weight:900;">★ 景品引き換え済み ★</div>
        <div style="font-size:0.86rem; font-weight:700; margin-top:4px; color:var(--color-text-primary);">
          ${safeName} さん｜${prizeLabel}
        </div>
        <div class="tabular-nums" style="font-family:var(--font-mono); font-size:0.8rem; font-weight:700; margin-top:4px;">
          受付番号：${player.redeemed.ticketNo}（${formatTimeHM(player.redeemed.redeemedAt)}）
        </div>
      </div>`;
    return;
  }

  if (state.prizeStatus === 'ended') {
    pill.textContent = '全制覇！';
    body.innerHTML = `
      <div style="border:2px solid var(--color-brand-primary); background:var(--color-brand-subtle); padding:14px; border-radius:8px; text-align:center;">
        <div style="font-family:var(--font-heading); font-size:1.08rem; font-weight:900; color:var(--color-brand-primary);">
          祝・${safeName}さん 4スポット完全制覇！
        </div>
        <p style="margin:6px 0 0; font-size:0.84rem; font-weight:700;">
          本日の景品配布は終了しましたが、全スポット制覇達成です！ご参加ありがとうございます！
        </p>
      </div>`;
    return;
  }

  pill.textContent = '引換OK！';
  const currentPrizeText =
    state.prizeStatus === 'umaibo'
      ? EVENT_INFO.prize.secondPrizeName
      : `${EVENT_INFO.prize.firstPrizeName}（先着10名）／以降 ${EVENT_INFO.prize.secondPrizeName}`;

  body.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px; background:var(--color-bg-washi); border:1.5px solid var(--color-border-subtle); border-radius:8px; padding:10px; margin-bottom:10px;">
      <img src="${import.meta.env.BASE_URL || './'}assets/frog-award.webp" alt="" width="44" height="44">
      <div style="min-width:0;">
        <div style="font-family:var(--font-heading); font-weight:900; font-size:0.95rem;">${safeName} さんの引換証</div>
        <div style="font-size:0.8rem; font-weight:700; color:var(--color-brand-primary);">${currentPrizeText}</div>
      </div>
    </div>
    <p style="margin:0 0 6px; font-size:0.88rem; font-weight:700;">
      <strong>${EVENT_INFO.prize.redemptionPlace}</strong>のスタッフにこの画面を見せてください。
    </p>
    <p style="margin:0; font-size:0.78rem; color:var(--color-accent-vermilion); font-weight:700;">
      ※下のボタンはスタッフが操作します。ご自身では押さないでください。
    </p>
    <div class="staff-verify-box">
      <label class="dads-checkbox-label" for="chkStaffConfirm">
        <input type="checkbox" id="chkStaffConfirm">
        <span>【スタッフ確認欄】景品をお渡ししました</span>
      </label>
      <button type="button" id="btnCompleteRedeem" class="dads-btn dads-btn-primary" disabled style="margin-top:8px;">
        <span>引き換えを完了する</span>
      </button>
    </div>`;

  const chk = document.getElementById('chkStaffConfirm') as HTMLInputElement | null;
  const btnRedeem = document.getElementById('btnCompleteRedeem') as HTMLButtonElement | null;
  if (chk && btnRedeem) {
    chk.addEventListener('change', () => {
      btnRedeem.disabled = !chk.checked;
    });
    btnRedeem.addEventListener('click', () => {
      if (!chk.checked) return;
      const rec = redeemCurrentPlayer(state);
      if (rec) {
        playStampChime(true, state.soundEnabled);
        launchConfetti(65, state.motionEnabled);
        renderAll();
        showToast(`${player.name}さんの景品引き換えを完了しました！`);
      }
    });
  }
}

function renderAll(): void {
  renderHeader();
  renderNavigationAndCta();
  renderHeroProgress();
  renderStampGrid();
  renderMaps();
  renderVoucher();
}

function awardStamp(spotId: SpotId, via: StampRecord['via']): void {
  const spot = getSpotById(spotId);
  if (!spot) return;

  const { newlyStamped, totalCount, player } = stampSpot(state, spot.id, via);
  renderAll();

  if (newlyStamped) {
    playStampChime(totalCount >= SPOTS.length, state.soundEnabled);
    launchConfetti(totalCount >= SPOTS.length ? 75 : 40, state.motionEnabled);
    openSpotDetailModal(spot.id, true);
  } else {
    showToast(`${player.name}さんは「${spot.shortName}」を押印済みです！`);
    openSpotDetailModal(spot.id, false);
  }
}

function openSpotDetailModal(spotId: SpotId, justStamped: boolean): void {
  const spot = getSpotById(spotId);
  if (!spot) return;
  const player = getCurrentPlayer(state);
  const rec = player.stamps[spot.id];
  const isStamped = Boolean(rec);
  const count = countPlayerStamps(player);

  const modal = document.getElementById('spotModal');
  const title = document.getElementById('spotModalTitle');
  const body = document.getElementById('spotModalBody');
  if (!modal || !title || !body) return;

  title.textContent = `SPOT ${spot.num}｜${spot.shortName}`;

  let html = '';
  if (justStamped) {
    html += `
      <div style="background:var(--color-accent-vermilion-subtle); border:2px solid var(--color-accent-vermilion); border-radius:8px; padding:10px; margin-bottom:12px; text-align:center;">
        <div style="font-family:var(--font-heading); font-weight:900; color:var(--color-accent-vermilion); font-size:0.98rem;">
          ${escapeHtml(player.name)}さんにスタンプを押しました！（${count} / 4）
        </div>
      </div>`;
  }

  if (isStamped && rec) {
    html += `
      <div style="display:flex; flex-direction:column; align-items:center; padding:12px; background:var(--color-bg-washi); border:2px solid var(--color-border-strong); border-radius:8px; margin-bottom:12px;">
        ${buildKaeruStampSvg(spot, justStamped && state.motionEnabled)}
        <div class="tabular-nums" style="margin-top:6px; font-family:var(--font-mono); font-size:0.8rem; font-weight:700; color:var(--color-brand-primary);">
          ${formatTimeHM(rec.stampedAt)} 押印済み
        </div>
      </div>`;

    const unstampedOthers = state.players.filter((p) => !p.stamps[spot.id]);
    if (unstampedOthers.length > 0) {
      html += `
        <div style="background:var(--color-brand-subtle); border:1.5px solid var(--color-brand-primary); border-radius:8px; padding:10px; margin-bottom:12px;">
          <div style="font-size:0.82rem; font-weight:700; margin-bottom:6px;">いっしょにいる他の参加者にも同じスタンプを押しますか？</div>
          <button type="button" id="btnStampAllSiblings" class="dads-btn dads-btn-primary" style="min-height:42px; font-size:0.84rem;">
            <span>全員（あと${unstampedOthers.length}人）にもまとめて押す</span>
          </button>
        </div>`;
    }
  } else {
    html += `
      <div style="padding:12px; background:var(--color-brand-subtle); border:1.5px solid var(--color-brand-primary); border-radius:8px; margin-bottom:12px;">
        <div style="font-weight:900; color:var(--color-brand-primary); font-size:0.82rem; margin-bottom:3px;">場所のヒント</div>
        <p style="margin:0; font-size:0.88rem; font-weight:700;">${spot.hintText}</p>
      </div>`;
  }

  html += `<p style="margin:0 0 14px; font-size:0.86rem;">${spot.descText}</p>`;

  if (!isStamped) {
    html += `
      <div style="display:grid; grid-template-columns:1fr; gap:8px;">
        <button type="button" id="btnModalScanNow" class="dads-btn dads-btn-vermilion"><span>QRコードをよみとる</span></button>
        <button type="button" id="btnModalJumpMap" class="dads-btn dads-btn-outline" style="min-height:44px; font-size:0.86rem;"><span>会場マップで場所を見る</span></button>
      </div>`;
  } else if (count >= SPOTS.length && !player.redeemed) {
    html += '<button type="button" id="btnModalGoVoucher" class="dads-btn dads-btn-primary"><span>景品引換証をひらく</span></button>';
  } else {
    html += '<button type="button" id="btnModalCloseDone" class="dads-btn dads-btn-outline"><span>スタンプ帳にもどる</span></button>';
  }

  body.innerHTML = html;
  modal.classList.add('is-open');

  document.getElementById('btnStampAllSiblings')?.addEventListener('click', () => {
    const nowIso = new Date().toISOString();
    state.players.forEach((p) => {
      if (!p.stamps[spot.id]) {
        p.stamps[spot.id] = { stampedAt: nowIso, via: 'family' };
      }
    });
    persistState(state);
    launchConfetti(45, state.motionEnabled);
    renderAll();
    openSpotDetailModal(spot.id, false);
    showToast(`全員のスタンプ帳に「${spot.shortName}」を押印しました！`);
  });

  document.getElementById('btnModalScanNow')?.addEventListener('click', () => {
    closeModal('spotModal');
    openScannerModal();
  });

  document.getElementById('btnModalJumpMap')?.addEventListener('click', () => {
    closeModal('spotModal');
    state.activeTab = 'map';
    state.activeMapMode = 'park';
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('btnModalGoVoucher')?.addEventListener('click', () => {
    closeModal('spotModal');
    state.activeTab = 'voucher';
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('btnModalCloseDone')?.addEventListener('click', () => closeModal('spotModal'));
}

function renderPlayersEditList(): void {
  const list = document.getElementById('playersEditList');
  const btnAdd = document.getElementById('btnModalAddPlayer');
  if (!list) return;

  const base = import.meta.env.BASE_URL || './';
  list.innerHTML = state.players
    .map((p, idx) => {
      const cnt = countPlayerStamps(p);
      const isCur = idx === state.currentPlayerIndex;
      return `
        <div style="display:flex; align-items:center; gap:8px; background:${isCur ? 'var(--color-brand-subtle)' : 'var(--color-bg-washi)'}; border:2px solid ${isCur ? 'var(--color-brand-primary)' : 'var(--color-border-subtle)'}; border-radius:8px; padding:8px;">
          <button type="button" data-select-player="${idx}" style="border:none; background:none; padding:0; cursor:pointer; display:flex; align-items:center; gap:6px;" aria-label="${escapeHtml(p.name)}に切り替え">
            <img src="${base}assets/frog-mascot.webp" alt="" width="30" height="30" style="background:${p.color}; border:1.5px solid #1A1A1C; border-radius:9999px; padding:1px;">
          </button>
          <input type="text" class="dads-input" data-player-name-idx="${idx}" value="${escapeHtml(p.name)}" maxlength="12" placeholder="なまえ" aria-label="参加者${idx + 1}の名前" style="min-height:40px; padding:6px 8px; font-size:0.9rem;">
          <button type="button" data-select-player="${idx}" style="min-height:40px; padding:4px 8px; border-radius:6px; border:1.5px solid var(--color-brand-primary); background:${isCur ? 'var(--color-brand-primary)' : '#FFF'}; color:${isCur ? '#FFF' : 'var(--color-brand-primary)'}; font-weight:900; font-size:0.74rem; cursor:pointer; white-space:nowrap;">
            ${isCur ? `選択中 ${cnt}/4` : `切替 ${cnt}/4`}
          </button>
          ${
            state.players.length > 1
              ? `<button type="button" data-remove-player="${idx}" style="min-height:40px; padding:4px 8px; border-radius:6px; background:#FFF; border:1.5px solid var(--color-accent-vermilion); color:var(--color-accent-vermilion); font-weight:900; font-size:0.74rem; cursor:pointer;">削除</button>`
              : ''
          }
        </div>`;
    })
    .join('');

  if (btnAdd) {
    btnAdd.style.display = state.players.length >= 5 ? 'none' : 'inline-flex';
  }

  list.querySelectorAll<HTMLButtonElement>('[data-select-player]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.currentPlayerIndex = Number(btn.getAttribute('data-select-player')) || 0;
      persistState(state);
      renderAll();
      renderPlayersEditList();
    });
  });

  list.querySelectorAll<HTMLInputElement>('[data-player-name-idx]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const i = Number(inp.getAttribute('data-player-name-idx'));
      if (state.players[i]) {
        state.players[i].name = inp.value.trim() || DEFAULT_PLAYER_NAMES[i] || `参加者${i + 1}`;
        persistState(state);
        renderHeader();
        renderHeroProgress();
        renderVoucher();
      }
    });
  });

  list.querySelectorAll<HTMLButtonElement>('[data-remove-player]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.getAttribute('data-remove-player'));
      if (state.players.length <= 1) return;
      state.players.splice(i, 1);
      if (state.currentPlayerIndex >= state.players.length) {
        state.currentPlayerIndex = state.players.length - 1;
      }
      persistState(state);
      renderAll();
      renderPlayersEditList();
    });
  });
}

const scanner = createScannerController({
  modalEl: document.getElementById('scannerModal')!,
  videoEl: document.getElementById('qrHiddenVideo') as HTMLVideoElement,
  canvasEl: document.getElementById('qrLiveCanvas') as HTMLCanvasElement,
  statusEl: document.getElementById('cameraStatusOverlay')!,
  feedbackEl: document.getElementById('scannerFeedbackMsg')!,
  onDetected: (spot) => {
    closeModal('scannerModal');
    awardStamp(spot.id, 'qr');
  }
});

function openScannerModal(): void {
  const modal = document.getElementById('scannerModal');
  const passInp = document.getElementById('passcodeInput') as HTMLInputElement | null;
  if (passInp) passInp.value = '';
  modal?.classList.add('is-open');
  scanner.start();
}

async function openStaffConsoleModal(): Promise<void> {
  const modal = document.getElementById('staffModal');
  const posterGrid = document.getElementById('qrPosterGrid');
  if (!modal || !posterGrid) return;

  const staffMod = await import('./features/staffConsole');
  await staffMod.renderStaffQrPosters(posterGrid);
  staffMod.bindStaffConsoleEvents({
    container: modal,
    currentPrizeStatus: state.prizeStatus,
    onStampSpot: (spotId) => {
      closeModal('staffModal');
      state.activeTab = 'rally';
      awardStamp(spotId, 'staff');
    },
    onCompleteAll: () => {
      const player = getCurrentPlayer(state);
      const nowIso = new Date().toISOString();
      SPOTS.forEach((sp) => {
        if (!player.stamps[sp.id]) player.stamps[sp.id] = { stampedAt: nowIso, via: 'staff' };
      });
      player.redeemed = null;
      state.lastStampedSpotId = 'kitchen';
      persistState(state);
      closeModal('staffModal');
      state.activeTab = 'rally';
      playStampChime(true, state.soundEnabled);
      launchConfetti(70, state.motionEnabled);
      renderAll();
      showToast(`${player.name}さんを4スポット完了にしました！`);
    },
    onResetCurrent: () => {
      const player = getCurrentPlayer(state);
      player.stamps = createBlankStamps();
      player.redeemed = null;
      persistState(state);
      closeModal('staffModal');
      renderAll();
      showToast(`${player.name}さんのスタンプ帳をリセットしました。`);
    },
    onPrizeStatusChange: (nextStatus: PrizeStatusMode) => {
      state.prizeStatus = nextStatus;
      persistState(state);
      renderAll();
      showToast('景品の在庫ステータスを更新しました。');
    }
  });
  modal.classList.add('is-open');
}

function bindEvents(): void {
  document.getElementById('btnToggleFurigana')?.addEventListener('click', () => {
    state.furigana = !state.furigana;
    persistState(state);
    renderHeader();
  });

  document.getElementById('btnOpenSettings')?.addEventListener('click', () => {
    document.getElementById('settingsModal')?.classList.add('is-open');
  });
  document.getElementById('btnCloseSettingsModal')?.addEventListener('click', () => closeModal('settingsModal'));

  document.getElementById('btnToggleMotion')?.addEventListener('click', () => {
    state.motionEnabled = !state.motionEnabled;
    persistState(state);
    renderAll();
  });

  document.getElementById('btnToggleSound')?.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    persistState(state);
    renderHeader();
    if (state.soundEnabled) playStampChime(false, true);
  });

  document.getElementById('btnOpenPlayers')?.addEventListener('click', () => {
    renderPlayersEditList();
    document.getElementById('playersModal')?.classList.add('is-open');
  });
  document.getElementById('btnClosePlayersModal')?.addEventListener('click', () => closeModal('playersModal'));
  document.getElementById('btnSavePlayersDone')?.addEventListener('click', () => closeModal('playersModal'));

  document.getElementById('btnModalAddPlayer')?.addEventListener('click', () => {
    if (state.players.length >= 5) return;
    const idx = state.players.length;
    state.players.push(createNewPlayer(idx, DEFAULT_PLAYER_NAMES[idx]));
    state.currentPlayerIndex = idx;
    persistState(state);
    renderAll();
    renderPlayersEditList();
  });

  document.getElementById('btnMascotCheer')?.addEventListener('click', () => {
    const img = document.getElementById('mascotDisplayImg');
    if (img && state.motionEnabled) {
      img.classList.remove('is-popping');
      void img.offsetWidth;
      img.classList.add('is-popping');
    }
    const sp = document.getElementById('mascotSpeechText');
    if (sp) {
      sp.textContent = CHEER_MESSAGES[state.cheerIdx % CHEER_MESSAGES.length];
      state.cheerIdx += 1;
    }
  });

  document.getElementById('btnPrizeStrip')?.addEventListener('click', () => {
    state.activeTab = 'voucher';
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.querySelectorAll<HTMLButtonElement>('.nav-item-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-tab') as AppTab | null;
      if (tab) {
        state.activeTab = tab;
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  });

  document.getElementById('btnPrimaryCta')?.addEventListener('click', () => {
    const player = getCurrentPlayer(state);
    const isComplete = countPlayerStamps(player) >= SPOTS.length;
    if (isComplete && !player.redeemed && state.activeTab !== 'voucher') {
      state.activeTab = 'voucher';
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      openScannerModal();
    }
  });

  document.getElementById('btnShowParkMap')?.addEventListener('click', () => {
    state.activeMapMode = 'park';
    renderMaps();
  });
  document.getElementById('btnShowCityMap')?.addEventListener('click', () => {
    state.activeMapMode = 'city';
    renderMaps();
  });

  document.getElementById('btnCloseScanner')?.addEventListener('click', () => closeModal('scannerModal'));
  document.getElementById('btnCloseSpotModal')?.addEventListener('click', () => closeModal('spotModal'));

  document.getElementById('qrFileInput')?.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (f) scanner.decodeFile(f);
    input.value = '';
  });

  document.getElementById('passcodeForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('passcodeInput') as HTMLInputElement | null;
    const fb = document.getElementById('scannerFeedbackMsg');
    const matched = resolveSpotFromInput(inp?.value ?? '');
    if (matched) {
      closeModal('scannerModal');
      awardStamp(matched.id, 'code');
    } else if (fb) {
      fb.textContent = '番号が違います。ポスター記載の4けた番号を確認してください。';
    }
  });

  // Hidden Staff Menu Trigger (Footer link OR 5-tap on edition pill)
  const openStaffAuth = () => {
    const inp = document.getElementById('staffPasswordInput') as HTMLInputElement | null;
    const err = document.getElementById('staffAuthError');
    if (inp) inp.value = '';
    if (err) err.textContent = '';
    document.getElementById('staffAuthModal')?.classList.add('is-open');
  };

  document.getElementById('btnStaffLoginTrigger')?.addEventListener('click', openStaffAuth);

  let tapCount = 0;
  let tapTimer: number | null = null;
  document.getElementById('secretEditionBadge')?.addEventListener('click', () => {
    tapCount += 1;
    if (tapTimer !== null) window.clearTimeout(tapTimer);
    tapTimer = window.setTimeout(() => {
      tapCount = 0;
    }, 1600);
    if (tapCount >= 5) {
      tapCount = 0;
      openStaffAuth();
    }
  });

  document.getElementById('btnCloseStaffAuth')?.addEventListener('click', () => closeModal('staffAuthModal'));
  document.getElementById('btnCloseStaffModal')?.addEventListener('click', () => closeModal('staffModal'));

  document.getElementById('staffAuthForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('staffPasswordInput') as HTMLInputElement | null;
    const err = document.getElementById('staffAuthError');
    const pw = (inp?.value ?? '').trim().toLowerCase();
    if (STAFF_PASSCODES.includes(pw)) {
      closeModal('staffAuthModal');
      void openStaffConsoleModal();
    } else if (err) {
      err.textContent = 'パスコードが正しくありません。';
    }
  });

  // Backdrop & Escape Dismissal
  const modalIds = ['scannerModal', 'spotModal', 'playersModal', 'settingsModal', 'staffAuthModal', 'staffModal'];
  modalIds.forEach((mId) => {
    document.getElementById(mId)?.addEventListener('click', (ev) => {
      if (ev.target === ev.currentTarget) closeModal(mId);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') modalIds.forEach(closeModal);
  });
}

function checkUrlAutoStamp(): void {
  try {
    const query = `${window.location.search || ''}&${window.location.hash || ''}`;
    const matched = resolveSpotFromInput(query);
    if (matched) {
      state.activeTab = 'rally';
      awardStamp(matched.id, 'qr');
      window.history?.replaceState?.({}, document.title, window.location.pathname);
    }
  } catch {
    // Ignore history API error
  }
}

function registerServiceWorker(): void {
  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    const base = import.meta.env.BASE_URL || './';
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${base}sw.js`).catch(() => {});
    });
  }
}

// Bootstrap
const loadedSync = loadStateSync(state);
bindEvents();
renderAll();
checkUrlAutoStamp();
registerServiceWorker();

if (!loadedSync) {
  loadFromIdb((idbRaw) => {
    if (!idbRaw) return;
    try {
      hydrateState(state, JSON.parse(idbRaw));
      renderAll();
    } catch {
      // Ignore corrupt backup
    }
  });
}
