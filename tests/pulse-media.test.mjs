import test from 'node:test';
import assert from 'node:assert/strict';
import { trustedMedia } from '../assets/pulse-media.js';
import { coverKind } from '../assets/pulse-art.js';

const page='https://openai.com/news/entry';
const media=url=>trustedMedia({page,slides:[{url}]});

test('render only direct files from supported origins',()=>{
  assert.equal(media('https://openai.com/clip.mp4?size=640').slides[0].video,true);
  assert.equal(media('https://cdn.openai.com/photo.jpg').slides[0].video,false);
  for(const url of ['https://openai.com/embed/1','http://openai.com/movie.mp4',
    'https://openai.com.evil.example/image.jpg','https://other@openai.com/file.jpg',
    'https://openai.com/picture.svg','data:text/plain,file.jpg','/local.png']){
    assert.equal(media(url),undefined);
  }
  assert.equal(trustedMedia({page:'https://other.example/',slides:[{url:'https://openai.com/p.png'}]}),undefined);
});

test('a missing or broken preview leaves a usable story',()=>{
  for(const row of [null,{}, {page,slides:[null]}, {page,slides:[]}]){
    assert.equal(trustedMedia(row),undefined);
  }
});

test('cover art distinguishes topics within a category',()=>{
  const art=headline=>coverKind({category:'AI Tools',headline});
  assert.equal(art('Programmable inference stack'),'stack');
  assert.equal(art('Virtual keyboard'),'hardware');
  assert.equal(art('Video compression'),'wave');
  assert.equal(coverKind({category:'AI Research',headline:'Training at scale'}),'knot');
});
