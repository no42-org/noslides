// Copyright 2026 Ronny Trommer <ronny@no42.org>
// SPDX-License-Identifier: Apache-2.0
//
// Light or dark theme for the flyer pages. Load it in <head> without defer:
// it sets data-theme on <html> before the first paint (a saved choice wins,
// else the system setting), then wires the #lights button once the page is
// parsed. The choice is saved in localStorage as "noslides-theme".
(() => {
  const root = document.documentElement;
  root.dataset.theme = localStorage.getItem('noslides-theme')
    || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  document.addEventListener('DOMContentLoaded', () => {
    const lights = document.getElementById('lights');
    if (!lights) return;
    // The switch names what it will do: "lights off" in the light theme.
    const label = () => {
      const dark = root.dataset.theme === 'dark';
      lights.textContent = dark ? 'lights on' : 'lights off';
      lights.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    };
    label();
    lights.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('noslides-theme', root.dataset.theme);
      label();
    });
  });
})();
