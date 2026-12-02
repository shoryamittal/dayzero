export function analysisOptions(mode) {
  return `<details class="rv-brief"><summary>Optional AI ${mode === 'review' ? 'review' : 'drafting'}</summary>
  <button type="button" class="rv-button rv-secondary" data-provider-check="${mode}">Check availability</button>
  <p role="status" data-provider-status></p><div data-provider-options></div></details>`;
}

if (typeof document !== 'undefined') document.addEventListener('click', async event => {
  const button = event.target.closest('[data-provider-check]');
  if (!button) return;
  const host = button.parentElement;
  const status = host.querySelector('[data-provider-status]');
  const review = button.dataset.providerCheck === 'review';
  button.disabled = true;
  status.textContent = 'Checking this workspace…';
  try {
    const response = await fetch(review ? '/api/review-ai' : '/api/assist', {credentials:'same-origin', cache:'no-store', signal:AbortSignal.timeout(6000)});
    const state = response.ok && await response.json();
    if (!state.available || !state.gatewayReady) throw Error();
    host.querySelector('[data-provider-options]').innerHTML = `<label><input type="checkbox" name="connectedAnalysis"> Use Gemini for this ${review ? 'review' : 'draft'}</label>
    <p>This sends ${review ? 'slide text, slide metadata and any attached PDF' : 'project notes and evidence'} to Gemini. Competition research uses the event details and supplied link. Google may use free-tier submissions to improve its products.</p>${review ? '<label>Matching slide PDF (optional, up to 2 MiB)<input name="matchingPDF" type="file" accept="application/pdf"></label><label><input type="checkbox" name="matchingOrder"> I checked that the PDF and PowerPoint have the same slides in the same order.</label>' : ''}`;
    status.textContent = 'Available. Select the option to use it for this submission.';
    button.hidden = true;
  } catch {
    status.textContent = 'AI is unavailable on this host. You can continue locally.';
  } finally { button.disabled = false; }
});

export async function matchingPDF(form) {
  if (!form.elements.connectedAnalysis?.checked) return '';
  const file = form.elements.matchingPDF?.files[0];
  if (!file) return '';
  if (!form.elements.matchingOrder?.checked) throw Error('Confirm that the PDF matches your slides.');
  if (file.size > 2 * 1024 * 1024 || await file.slice(0,5).text() !== '%PDF-') throw Error('Choose a matching PDF under 2 MiB.');
  const encoded = await new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(Error('The PDF could not be read.'));
    reader.readAsDataURL(file);
  });
  return encoded;
}
