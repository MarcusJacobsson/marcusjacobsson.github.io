// Draws a QR code without any library or outside service. It makes only the one size a Room link needs:
// version 4 (33 x 33), error correction M, up to 62 characters, always with mask 0.
function qrCode(text) {
  'use strict';
  const SIZE = 33, BLOCKS = 2, DATA_PER_BLOCK = 32, CHECK_PER_BLOCK = 18;

  // Data: 4 bits for "bytes", 8 bits for the length, the text, then padding.
  const bytes = [...new TextEncoder().encode(text)];
  const capacity = BLOCKS * DATA_PER_BLOCK;
  if (bytes.length > capacity - 2) throw new RangeError('Too long for this QR code');
  const nibbles = [4, bytes.length >> 4, bytes.length & 15, ...bytes.flatMap((b) => [b >> 4, b & 15]), 0];
  const data = [];
  for (let i = 0; i < nibbles.length; i += 2) data.push((nibbles[i] << 4) | nibbles[i + 1]);
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);

  // Reed-Solomon error correction over GF(256).
  const multiply = (a, b) => {
    let product = 0;
    for (let bit = 7; bit >= 0; bit--) product = (product << 1) ^ ((product >> 7) * 0x11d) ^ (((b >> bit) & 1) * a);
    return product;
  };
  const divisor = Array(CHECK_PER_BLOCK).fill(0);
  divisor[CHECK_PER_BLOCK - 1] = 1;
  for (let i = 0, root = 1; i < CHECK_PER_BLOCK; i++, root = multiply(root, 2)) {
    for (let j = 0; j < CHECK_PER_BLOCK; j++) divisor[j] = multiply(divisor[j], root) ^ (divisor[j + 1] ?? 0);
  }
  const checkBytes = (block) => {
    const rest = Array(CHECK_PER_BLOCK).fill(0);
    for (const byte of block) {
      const factor = byte ^ rest.shift();
      rest.push(0);
      divisor.forEach((d, i) => { rest[i] ^= multiply(d, factor); });
    }
    return rest;
  };
  const blocks = [data.slice(0, DATA_PER_BLOCK), data.slice(DATA_PER_BLOCK)];
  const interleave = (parts) => parts[0].flatMap((_, i) => parts.map((part) => part[i]));
  const codewords = [...interleave(blocks), ...interleave(blocks.map(checkBytes))];

  // Fixed patterns. Cells still undefined afterwards hold the data.
  const cells = Array.from({ length: SIZE }, () => Array(SIZE));
  const set = (x, y, dark) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) cells[y][x] = Boolean(dark); };
  for (let i = 0; i < SIZE; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const square = (cx, cy, radius, lightRings) => {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        set(cx + dx, cy + dy, !lightRings.includes(Math.max(Math.abs(dx), Math.abs(dy))));
      }
    }
  };
  square(3, 3, 4, [2, 4]);
  square(SIZE - 4, 3, 4, [2, 4]);
  square(3, SIZE - 4, 4, [2, 4]);
  square(26, 26, 2, [1]);

  // Format information, twice. 0x5412 means error correction M with mask 0.
  const format = (i) => (0x5412 >> i) & 1;
  for (let i = 0; i < 15; i++) {
    if (i < 6) set(8, i, format(i));
    else if (i < 8) set(8, i + 1, format(i));
    else if (i === 8) set(7, 8, format(i));
    else set(14 - i, 8, format(i));
    if (i < 8) set(SIZE - 1 - i, 8, format(i));
    else set(8, SIZE - 15 + i, format(i));
  }
  set(8, SIZE - 8, true);

  // Data in two-column strips from the right, alternately up and down, skipping the timing column.
  let bit = 0;
  for (let right = SIZE - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    const up = ((right + 1) & 2) === 0;
    for (let i = 0; i < SIZE; i++) {
      const y = up ? SIZE - 1 - i : i;
      for (const x of [right, right - 1]) {
        if (cells[y][x] !== undefined) continue;
        const value = ((codewords[bit >> 3] ?? 0) >> (7 - (bit & 7))) & 1;
        cells[y][x] = Boolean(value) !== ((x + y) % 2 === 0);
        bit++;
      }
    }
  }

  // Dark cells on white, with the required empty border of four cells.
  const make = (name, attributes) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  };
  const shape = cells.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  const svg = make('svg', {
    viewBox: `0 0 ${SIZE + 8} ${SIZE + 8}`, role: 'img', 'aria-label': 'QR code for this link', 'shape-rendering': 'crispEdges',
  });
  svg.append(make('rect', { width: '100%', height: '100%', fill: '#fff' }), make('path', { d: shape, fill: '#000' }));
  return svg;
}
