/* STAND-IN for building the bike: a plain night. */
import { T } from './core.js';
export function makePlace() { const group = new T.Group(), m = new T.Mesh(new T.SphereGeometry(900, 24, 12), new T.MeshBasicMaterial({ color: '#0c2227', side: T.BackSide })); group.add(m); return { group, update() {} }; }
