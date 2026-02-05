import {LufthansaPlugin} from './lufthansa/index.ts';
import type {SearchPlugin} from '../types.ts';

export const allPlugins: SearchPlugin[] = [new LufthansaPlugin()];

export {LufthansaPlugin} from './lufthansa/index.ts';
