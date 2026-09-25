// Show source wording, never a generated summary or a cut-off sentence.
export function openingSentence(text) {
  const source=String(text||'').trim();
  if(!source)return '';
  const first=Array.from(new Intl.Segmenter('en',{granularity:'sentence'}).segment(source))[0].segment.trim();
  return /^(?:Dr|Mr|Mrs|Ms|Prof|Sr|Jr)\.$/i.test(first)?'':first;
}
