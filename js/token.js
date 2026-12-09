// Copy-to-clipboard for the contract address, with a fallback for browsers without the Clipboard API.
(() => {
  const btn = document.getElementById('copy'), toast = document.getElementById('toast');
  const show = (m) => { toast.textContent = m; toast.classList.add('on'); clearTimeout(show.t); show.t = setTimeout(() => toast.classList.remove('on'), 1800); };
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    ta.remove(); return ok;
  }
  btn.addEventListener('click', async () => {
    const ok = await copy(btn.dataset.ca);
    btn.classList.toggle('ok', ok); btn.querySelector('span').textContent = ok ? 'Copied' : 'Copy';
    show(ok ? 'Contract address copied' : 'Select the address and copy it');
    setTimeout(() => { btn.classList.remove('ok'); btn.querySelector('span').textContent = 'Copy'; }, 1800);
  });
})();
