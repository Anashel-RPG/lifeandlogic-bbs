// follows: proof
import { describe, expect, it } from 'vitest';
import { couldBe, nameFor, tidyName, typeOf } from '../../workers/bbs/src/files/kinds';
import { bytes, png } from './play';

const is = (...parts: (string | number[])[]) => typeOf(bytes(...parts), true);

describe('what a file is', () => {
  it('each of the ten types is known by its first bytes', () => {
    expect([
      typeOf(png(), true), is([0xff, 0xd8, 0xff, 0xe0], 'JFIF'), is('GIF89a....'), is('RIFF....WEBPVP8 '), is('Plain words, with <b>marks</b> inside.'), is('%PDF-1.7\n'), is('PK\x03\x04'),
      is('ID3\x04'), is([0xff, 0xfb, 0x90, 0x00]), is('RIFF....WAVEfmt '), is([0, 0, 0, 24], 'ftypisom'),
    ]).toEqual(['png', 'jpeg', 'gif', 'webp', 'txt', 'pdf', 'zip', 'mp3', 'mp3', 'wav', 'mp4']);
  });
  it('a page, a drawing and a program are none of them', () => {
    for (const text of [
      '<!DOCTYPE html><html><script>1</script>', '\n  <HTML>', '<script>1</script>', '<svg xmlns="http://www.w3.org/2000/svg">', '<?xml version="1.0"?><svg/>', '<!-- a note --><svg/>',
      '\xef\xbb\xbf<html>', '#!/bin/sh\nrm', '<?php 1', '<body onload=x>', 'MZ\x90\0 a program', '\x7fELF\x02', '\xca\xfe\xba\xbe\0\0', '\x89PNG\r\n', '\x89PNG\r\n\x1a\n and no picture',
    ]) expect(is(text), text).toBe(null);
    expect(is([0xff, 0xfe], '<\0h\0t\0m\0l\0>\0')).toBe(null);
    expect(is([0, 0, 0, 24], 'ftypheic')).toBe(null);
    expect(is()).toBe(null);
  });
  it('a page that begins with another tag, a slash or a line of its own kind is none of them either', () => {
    for (const text of [
      '<svg/onload=alert(1)>', '<img src=x onerror=alert(1)>', '<IMG/src=x>', '<meta http-equiv=refresh content="0;url=https://example.test">',
      '<link rel=stylesheet href=x>', '<form action=x><input name=y>',
      '<input autofocus onfocus=alert(1)>', '<video src=x onerror=alert(1)>', '<video controls><source src=x>',
      '<body/onload=alert(1)>', '<object data=x>', '<embed src=x>',
      '<math><mtext>', '<audio src=x>', '<base href=x>', '<details open ontoggle=alert(1)>', '<xsl:stylesheet version="1.0">', '<rss version="2.0">',
      '<feed xmlns="http://www.w3.org/2005/Atom">', '<!DOCTYPE svg PUBLIC "x">', '<!doctype rss>', '<custom-tag onclick=x>',
      '\xef\xbb\xbf<img src=x>', ' \r\n\t\x0c<img src=x>', '<!-- a note -->\n<img src=x>', `${' '.repeat(5000)}<img src=x>`, `\xef\xbb\xbf${'\n'.repeat(3000)}<html>`,
    ]) expect(is(text), text.trim()).toBe(null);
  });
  it('a chat, a heart and words about pages are text', () => {
    for (const text of [
      '<nick> hello', '<Mara Chen> hello <Bo> hi', '<nick> a = b', '<link> see you at six', '<3', '<3 <3 you = me', '< 5 and > 2', '<- this way', '<mara@example.com> wrote = this',
      'The tag <img src=x> shows a picture.', 'html <html><body>', 'a < b = c', '<nick>', 'Dear all, <script>1</script>',
    ]) expect(is(text), text).toBe('txt');
  });
  it('words with accents are text, in the old way of writing them too, and when the reading stops inside a letter', () => {
    expect(is('caf\xe9 au lait')).toBe('txt');
    expect(is([0xff, 0xfe], 'h\0i\0')).toBe('txt');
    expect(typeOf(new TextEncoder().encode('an été').slice(0, 4), false)).toBe('txt');
  });
});

describe('the name', () => {
  it('must agree with the bytes', () => {
    expect([nameFor('x.pdf', 'txt'), nameFor('photo.png', 'txt'), nameFor('run.bat', 'txt'), nameFor('song.mp3', 'png'), nameFor('a.zip', 'zip')]).toEqual([null, null, null, null, 'a.zip']);
    expect([couldBe('x.exe'), couldBe('page.html'), couldBe('drawing.svg'), couldBe('a.PNG'), couldBe('README')]).toEqual([false, false, false, true, true]);
  });
  it('takes its true ending when one picture is named as another, or when it has none', () => {
    expect([nameFor('holiday.PNG', 'jpeg'), nameFor('README', 'txt'), nameFor('v1.2', 'txt'), nameFor('film.m4v', 'mp4')]).toEqual(['holiday.jpg', 'README.txt', 'v1.2.txt', 'film.m4v']);
  });
  it('is cut before its ending, and holds on one line', () => {
    expect(tidyName(`${'a'.repeat(400)}.png`)).toBe(`${'a'.repeat(176)}.png`);
    expect([tidyName('two\nlines .txt'), tidyName('   ')]).toEqual(['two lines .txt', 'file']);
  });
});
