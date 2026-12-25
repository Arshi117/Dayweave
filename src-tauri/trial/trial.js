// Counts presses. `examples/check_shell.rs` reads the coloured squares, which change with each press.
addEventListener('pointerdown', event => {
  const piece = event.target.closest('section')
  const count = piece ? piece.querySelector('b') : document.getElementById('strays')
  count.textContent = Number(count.textContent) + 1
  const swatch = piece ? piece.querySelector('.swatch') : document.getElementById('stray')
  swatch.classList.toggle('odd')
})
