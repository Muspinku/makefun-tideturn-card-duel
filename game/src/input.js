// Keyboard + mouse wiring. Mouse uses one delegated click handler over
// data-action attributes; keys mirror every mouse path.
export const SLOT_KEYS = {
  ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3,
};

export function bindInput(root, dispatch) {
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target || target.disabled) return;
    dispatch(target.dataset.action, target.dataset.index, event);
  });
  root.addEventListener('keydown', (event) => {
    const target = event.target.closest?.('[data-action="slot"]');
    if (target && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      dispatch('slot', target.dataset.index, event);
    }
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key >= '1' && key <= '5') {
      dispatch('hand', String(Number(key) - 1), event);
    } else if (key in SLOT_KEYS) {
      event.preventDefault();
      dispatch('slot-key', String(SLOT_KEYS[key]), event);
    } else if (key === ' ') {
      event.preventDefault();
      dispatch('end-turn', '', event);
    } else if (key === 'c' || key === 'C') dispatch('captain', '', event);
    else if (key === 'h' || key === 'H' || key === 'Escape') dispatch('help', '', event);
    else if (key === 'm' || key === 'M') dispatch('mute', '', event);
    else if (key === 'p' || key === 'P') dispatch('pause', '', event);
    else if (key === 'Enter') dispatch('confirm', '', event);
  });
}

export function fitStage(root) {
  const apply = () => {
    const stage = root.querySelector('.stage');
    if (!stage) return;
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.setProperty('--fit', String(scale));
    stage.style.transform = `scale(${scale})`;
  };
  window.addEventListener('resize', apply);
  return apply;
}
