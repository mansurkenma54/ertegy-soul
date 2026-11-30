import { $, state, toast, escapeHTML, locale, moralLabels } from './common.js';
import { illustrationAsset } from './scenes.js';

const encode = value => new TextEncoder().encode(value);
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  return crc >>> 0;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}
function header(size) {
  const bytes = new Uint8Array(size);
  return { bytes, view: new DataView(bytes.buffer) };
}
/** Creates the uncompressed ZIP container required by EPUB. */
export function zipEpub(files) {
  const chunks = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  for (const [name, value] of files) {
    const path = encode(name), data = typeof value === 'string' ? encode(value) : value, crc = crc32(data);
    const local = header(30), central = header(46);
    const { view: l } = local, { view: c } = central;
    l.setUint32(0, 0x04034b50, true); c.setUint32(0, 0x02014b50, true);
    l.setUint16(4, 20, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true);
    l.setUint16(12, 33, true); c.setUint16(14, 33, true);
    l.setUint32(14, crc, true); c.setUint32(16, crc, true);
    l.setUint32(18, data.length, true); l.setUint32(22, data.length, true);
    c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    l.setUint16(26, path.length, true); c.setUint16(28, path.length, true);
    c.setUint32(42, offset, true);
    chunks.push(local.bytes, path, data); directory.push(central.bytes, path);
    offset += 30 + path.length + data.length; directorySize += 46 + path.length;
  }
  const end = header(22);
  end.view.setUint32(0, 0x06054b50, true);
  end.view.setUint16(8, files.length, true); end.view.setUint16(10, files.length, true);
  end.view.setUint32(12, directorySize, true); end.view.setUint32(16, offset, true);
  return new Blob([...chunks, ...directory, end.bytes], { type: 'application/epub+zip' });
}
async function jpegFromURL(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d').drawImage(image, 0, 0);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .84));
  return new Uint8Array(await blob.arrayBuffer());
}

export async function exportEpub() {
  const story = state.story;
  if (!story) return;
  const button = $('#epubButton');
  button.disabled = true;
  try {
    await saveEpub(story);
  } catch {
    toast('The e-book could not be created. Try Print / PDF.');
  } finally {
    button.disabled = false;
  }
}

async function saveEpub(story) {
  const title = escapeHTML(story.title);
  const language = locale[story.language] || 'en-US';
  const xml = '<?xml version="1.0" encoding="UTF-8"?>';
  const html = (heading, body) => xml + '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="' + language +
    '"><head><title>' + heading + '</title><link rel="stylesheet" href="book.css"/></head><body>' + body + '</body></html>';
  const chapters = [{ title, body: '<section class="cover"><p>☾ · ✦</p><h1>' + title + '</h1><p>Ertegy Soul</p></section>' }];
  const artFiles = new Map();
  for (const [index, page] of story.pages.entries()) {
    const { src, alt } = illustrationAsset(page, index, story);
    let art = artFiles.get(src);
    if (!art) {
      art = { key: 'art' + artFiles.size, bytes: await jpegFromURL(src) };
      artFiles.set(src, art);
    }
    const heading = escapeHTML(page.heading || String(index + 1));
    const ending = index === story.pages.length - 1 ? '<aside><h2>' + (moralLabels[story.language] || moralLabels.English) +
      '</h2><p>' + escapeHTML(story.moral) + '</p></aside>' : '';
    chapters.push({ title: heading, body: '<h1>' + heading + '</h1><img src="' + art.key + '.jpg" alt="' +
      escapeHTML(alt) + '"/><p>' + escapeHTML(page.text) + '</p>' + ending });
  }
  if (story.questions?.length) chapters.push({ title: '✦', body: '<h1>✦</h1><ol>' +
    story.questions.map(question => '<li>' + escapeHTML(question) + '</li>').join('') + '</ol>' });
  const toc = chapters.map((chapter, index) => '<li><a href="p' + index + '.xhtml">' + chapter.title + '</a></li>').join('');
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const photos = [...artFiles.values()];
  const items = chapters.map((_chapter, index) => '<item id="p' + index + '" href="p' + index +
    '.xhtml" media-type="application/xhtml+xml"/>').join('') +
    photos.map(({ key }) => '<item id="' + key + '" href="' + key + '.jpg" media-type="image/jpeg"/>').join('');
  const spine = chapters.map((_chapter, index) => '<itemref idref="p' + index + '"/>').join('');
  const files = [
    ['mimetype', 'application/epub+zip'],
    ['META-INF/container.xml', xml + '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
    ['OEBPS/book.opf', xml + '<package version="3.0" xmlns="http://www.idpf.org/2007/opf" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:' +
      crypto.randomUUID() + '</dc:identifier><dc:title>' + title + '</dc:title><dc:language>' + language + '</dc:language><dc:creator>Ertegy Soul</dc:creator><meta property="dcterms:modified">' +
      modified + '</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="style" href="book.css" media-type="text/css"/>' +
      items + '</manifest><spine>' + spine + '</spine></package>'],
    ['OEBPS/nav.xhtml', html(title, '<nav epub:type="toc" id="toc"><h1>' + title + '</h1><ol>' + toc + '</ol></nav>')],
    ['OEBPS/book.css', 'body{font:1.1em/1.6 Georgia,serif;color:#2b2041;padding:6%;background:#fff9ed}img{display:block;max-width:100%;height:auto}p{line-height:1.7}aside{padding:1em;background:#f8e8c6}.cover{text-align:center;padding:23% 9%;border:3px double #a77e38}'],
    ...photos.map(({ key, bytes }) => ['OEBPS/' + key + '.jpg', bytes]),
    ...chapters.map((chapter, index) => ['OEBPS/p' + index + '.xhtml', html(chapter.title, chapter.body)])
  ];
  const url = URL.createObjectURL(zipEpub(files));
  const link = document.createElement('a');
  link.href = url; link.download = 'ertegy-soul.epub';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
