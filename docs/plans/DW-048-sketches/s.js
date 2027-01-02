// ?look=dark|light and ?lang=en; the pages work without it too.
{
  const ask = new URLSearchParams(location.search), root = document.documentElement
  if (ask.get('look')) root.dataset.look = ask.get('look')
  const say = lang => {
    root.lang = lang === 'en' ? 'en' : 'zh-CN'
    for (const e of document.querySelectorAll('[data-en]')) {
      e.dataset.zh ??= e.innerHTML
      e.innerHTML = lang === 'en' ? e.dataset.en : e.dataset.zh
    }
    for (const b of document.querySelectorAll('[data-say]')) b.textContent = lang === 'en' ? '中文' : 'English'
  }
  let lang = ask.get('lang') === 'en' ? 'en' : 'zh'
  say(lang)
  for (const b of document.querySelectorAll('[data-say]')) b.onclick = () => say((lang = lang === 'en' ? 'zh' : 'en'))
}
