import * as xb from 'xrblocks';
import { MuseumApp } from './MuseumApp';

document.addEventListener('DOMContentLoaded', () => {
  xb.add(new MuseumApp());
  xb.init(new xb.Options());
});
