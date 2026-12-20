import { sanitizeFileName } from './uploaded-file.js';

describe('sanitizeFileName', () => {
  it.each([
    ['report.pdf', 'report.pdf'],
    ['пароль.env', 'пароль.env'],
    ['🔑 keys.txt', '🔑 keys.txt'],
    ['../../etc/passwd', 'passwd'],
    ['C:\\Users\\me\\id_rsa', 'id_rsa'],
    ['line\r\nbreak.txt', 'linebreak.txt'],
    ['  spaced.txt  ', 'spaced.txt'],
    ['', 'file'],
    ['../', 'file'],
  ])('%j -> %j', (input, expected) => {
    expect(sanitizeFileName(input)).toBe(expected);
  });

  it('caps the length at 255 characters', () => {
    expect(sanitizeFileName(`${'a'.repeat(300)}.txt`)).toHaveLength(255);
  });
});
