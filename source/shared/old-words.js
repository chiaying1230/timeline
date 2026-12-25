/* Words quoted from the newspapers and laws of the time: always in 「」, and in the serif face (.old). */
const OldWords = (() => {
  // Written by the people who coded the clippings, not printed in a newspaper.
  const OURS = ['其他用詞', '泛稱身障者'];
  // One code can hold two words: 白痴／低能 → 「白痴」／「低能」.
  const quote = word => OURS.includes(word) ? word : word.split(/[／/]/).map(w => `「${w}」`).join('／');
  const list = words => words.map(quote).join('、');
  // Only in clippings and laws are quotation marks quotations; elsewhere they mark a technical term.
  const from = event => event.track === 'news' || event.track === 'law';
  const html = escaped => escaped.replace(/「[^「」]*」/g, '<span class="old">$&</span>');
  const nodes = text => text.split(/(「[^「」]*」)/).filter(Boolean).map(t => t[0] === '「' ? Object.assign(document.createElement('span'), {className: 'old', textContent: t}) : t);
  return {quote, list, from, html, nodes};
})();
