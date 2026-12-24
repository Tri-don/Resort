/* Every choice in the model, and the ready-made styles that combine them.
   To add a colour or a style, add a line here; the panel builds itself from this file. */
window.RoomStyles = (function () {
  "use strict";
  const parts = {
    layout: { label: "Furniture layout", options: {
      classic: { name: "Classic with desk" },
      lounge: { name: "Sofa by the side glass" },
      platform: { name: "Low platform" },
      window: { name: "Window seat" },
      family: { name: "Family bed and bistro" },
      stagger: { name: "Beds on opposite walls" },
    } },
    veranda: { label: "Veranda", options: {
      tea: { name: "Tea terrace", rail: "timber", floor: "deckWood" },
      lounge: { name: "Outdoor lounge", rail: "glass", floor: "deckStone" },
      fire: { name: "Fire bowl", rail: "metal", floor: "deckSlate" },
      garden: { name: "Garden deck", rail: "timber", floor: "deckWood" },
      swing: { name: "Swing and loungers", rail: "glass", floor: "deckTerracotta" },
      bare: { name: "Empty", rail: "", floor: "deckStone" },
    } },
    floor: { label: "Room floor", options: {
      oak: { name: "Oak planks", material: "wood" },
      smoked: { name: "Smoked oak planks", material: "wood2" },
      pale: { name: "Pale ash planks", material: "woodPale" },
      gloss: { name: "Beige reflective tile", material: "gloss" },
      terrazzo: { name: "Terrazzo", material: "terrazzo" },
      slate: { name: "Grey stone tile", material: "stone" },
    } },
    accent: { label: "Wall behind the beds", options: {
      low: { name: "Low timber panelling" },
      fluted: { name: "Grooved fibre, full height" },
      wave: { name: "Wave fibre, full height" },
      panels: { name: "Large fibre panels, metal trim" },
    } },
    pillars: { label: "Pillars", options: {
      flush: { name: "Flush with outer walls" },
      painted: { name: "Showing, painted" },
      concrete: { name: "Showing, grey" },
    } },
    accentColor: { label: "Bed wall colour", swatch: true, options: {
      timber: { name: "Warm timber", color: "#94694a" },
      walnut: { name: "Walnut", color: "#94705a" },
      bronze: { name: "Golden bronze", color: "#a06d38", metal: true },
      green: { name: "Fern green", color: "#61735f" },
      indigo: { name: "Slate indigo", color: "#46546b" },
      terracotta: { name: "Terracotta", color: "#ac6a50" },
      charcoal: { name: "Charcoal", color: "#4b4a48" },
    } },
    wall: { label: "Wall paint", swatch: true, options: {
      ivory: { name: "Ivory", color: "#f1ede5" },
      clay: { name: "Clay white", color: "#e2d7c6" },
      champagne: { name: "Champagne", color: "#e6d6b8" },
      mist: { name: "Mountain mist", color: "#d3dade" },
      sage: { name: "Pale sage", color: "#d5dccd" },
      blush: { name: "Blush", color: "#ebd5c8" },
    } },
    bath: { label: "Bathroom wall", swatch: true, options: {
      terracotta: { name: "Soft terracotta", color: "#b8917a" },
      green: { name: "Deep green", color: "#68776c" },
      bronze: { name: "Bronze gold", color: "#ad8757" },
      indigo: { name: "Dusk indigo", color: "#5b6981" },
      sand: { name: "Sand", color: "#cdbb98" },
      brick: { name: "Brick rose", color: "#9d6250" },
    } },
    fabric: { label: "Fabrics", swatch: true, options: {
      teal: { name: "Teal and mustard", color: "#5f7a78", second: "#c9a35f", soft: "#b9a88c", rug: "#d8cdb8", curtain: "#e6dcc8" },
      rust: { name: "Rust and oat", color: "#a8644a", second: "#cdbfa8", soft: "#cdbfa8", rug: "#d6c8b1", curtain: "#e6dcc8" },
      moss: { name: "Moss and oat", color: "#6d7a63", second: "#c8a877", soft: "#d0c6b0", rug: "#e2dcc9", curtain: "#e9e4d4" },
      gold: { name: "Bronze and champagne", color: "#8e6438", second: "#d9c096", soft: "#dccbaa", rug: "#eadcc0", curtain: "#dcc190" },
      indigo: { name: "Indigo and sand", color: "#3f5277", second: "#c2a27c", soft: "#c3c7ca", rug: "#d3d5d4", curtain: "#dde0e0" },
      plum: { name: "Plum and rose", color: "#7c4453", second: "#c99a8a", soft: "#dcc8bd", rug: "#e8d9cf", curtain: "#ecdcd2" },
    } },
    finish: { label: "Furniture finish", swatch: true, options: {
      oak: { name: "Oak", color: "#a87b52", dark: "#6b4a33", door: "#7a5438", doorPanel: "#94694a", metal: "#8d918f" },
      smoked: { name: "Smoked oak", color: "#8a6245", dark: "#4a372b", door: "#6b4a35", doorPanel: "#7d573f", metal: "#8d918f" },
      walnut: { name: "Walnut", color: "#7d5339", dark: "#4b3125", door: "#6a4531", doorPanel: "#7d5339", metal: "#a08a6c" },
      pale: { name: "Pale ash", color: "#cfb68f", dark: "#9c805c", door: "#bda179", doorPanel: "#cfb68f", metal: "#8d918f" },
      black: { name: "Black ash", color: "#4b4845", dark: "#2b2a29", door: "#3a3836", doorPanel: "#4b4845", metal: "#77797a" },
      bronze: { name: "Champagne and bronze", color: "#c2a274", dark: "#87592c", door: "#8d6537", doorPanel: "#a87f4c", metal: "#c99d58", metallic: true },
    } },
  };
  /* Little plans for the menu, in feet: kind, x, z, width, depth. Drawn from the furniture in room.js. */
  const plans = {
    layout: {
      classic: [["rug",8.4,2.2,7,10.7],["bed",10.4,1.3,6.8,5.2],["bed",10.4,8.6,6.8,5.2],["table",15.8,0.1,1.4,1.1],["table",15.8,6.8,1.4,1.5],["table",15.8,13.9,1.4,1.1],["table",0.9,0.9,1.2,6],["table",0.8,7.5,1.6,3.6],["seat",1.3,12.8,2.4,2.4],["seat",5.3,12.8,2.4,2.4],["table",3.8,13.6,1.4,1.4],["seat",8.8,0.1,2.8,1],["plant",14,14.8,2.5,2.5]],
      lounge: [["rug",8,2.2,7.4,10.7],["bed",10.3,1.3,6.9,5.2],["bed",10.3,8.6,6.9,5.2],["table",15.9,0.1,1.1,1.1],["table",15.9,7.0,1.1,1.1],["table",15.9,13.9,1.1,1.1],["table",1,1.1,1.4,5.7],["seat",0.7,12.4,3,3.9],["table",4,13.5,1.8,1.8],["seat",6.2,12.8,1.4,1.4],["seat",6.2,14.8,1.4,1.4],["seat",2.3,8.7,1.4,1.4],["plant",14,14.8,2.5,2.5]],
      platform: [["rug",9.8,0.3,7.4,14.5],["rug",1.2,12.2,6.1,4.3],["bed",10.3,1.3,6.6,5.2],["bed",10.3,8.6,6.6,5.2],["seat",1,0.9,1.6,10.2],["table",3,13.4,2.6,2],["seat",1.6,13.9,1.2,1],["seat",5.8,13.9,1.2,1],["seat",3,12.3,1.2,1],["seat",4.4,12.3,1.2,1],["plant",14,14.8,2.5,2.5]],
      window: [["rug",8,2.2,7.4,10.7],["bed",10.3,1.3,6.9,5.2],["bed",10.3,8.6,6.9,5.2],["table",15.9,0.1,1.3,1.1],["table",15.9,6.8,1.3,1.5],["table",15.9,13.9,1.3,1.1],["seat",0.6,12.4,2.9,4],["table",4.2,13.6,1.5,1.5],["seat",5.9,13.2,2.4,2.4],["table",1,0.9,1.8,10.3],["seat",2.1,7.7,1.2,1.2],["seat",2.1,9.5,1.2,1.2],["plant",14,14.8,2.5,2.5]],
      family: [["rug",8,1.1,7.4,11],["bed",10.3,1.5,6.9,5.2],["bed",10.3,6.5,6.9,5.2],["table",15.9,0.1,1.3,1.2],["table",15.9,11.8,1.3,1.2],["seat",8.6,3.5,1.3,6.2],["table",1,3.1,1.4,7.1],["seat",1.1,12.4,6,3],["seat",1.1,15.4,2.3,1.1],["table",4.5,15.4,1.2,1.2],["table",13.3,14.0,2.2,2.2],["seat",12,14.4,1.4,1.4],["seat",15.4,14.4,1.4,1.4],["plant",0.6,0.7,2.5,2.5]],
      stagger: [["rug",9.6,8.1,5,6],["bed",10.3,1.3,6.9,5.2],["bed",1,6.0,6.9,5.2],["table",16,0.1,1.1,1.1],["table",16,6.6,1.1,1.1],["table",1.1,4.8,1.1,1.1],["table",1.1,11.2,1.1,1.1],["table",1,0.5,1.4,4],["seat",14.2,8.5,3,6],["table",11,9.7,2.3,3.4],["seat",1.3,13.5,2.4,2.4],["seat",5.2,13.5,2.4,2.4],["table",3.8,14.3,1.2,1.2],["table",15.8,14.8,1.4,1.5]],
    },
    veranda: {
      tea: [["table",7.4,5,3.3,3.3],["seat",8.3,3.6,1.4,1.4],["seat",8.3,8.2,1.4,1.4],["seat",6,5.9,1.4,1.4],["seat",10.6,5.9,1.4,1.4],["plant",0.3,2,1.4,8],["plant",2.6,10.1,3.4,1.3],["plant",12,10.1,3.6,1.3],["seat",15.9,2,1.7,5.5]],
      lounge: [["rug",4,3.2,9.6,5.2],["seat",0.7,2.4,3,7],["seat",4.2,8.4,6.6,3],["table",5.2,4.6,3.4,2.2],["seat",11.4,4.4,2.4,2.4],["seat",11.5,7.3,1.4,1.4],["plant",16.3,1,1.4,8],["plant",0.4,10,3.2,1.4]],
      fire: [["rug",4.4,1.7,9.2,9.2],["table",7.5,4.8,2.9,2.9],["seat",4.4,5.1,2.4,2.4],["seat",11.2,5.1,2.4,2.4],["seat",6,8.6,2.4,2.4],["seat",9.6,8.6,2.4,2.4],["plant",0.3,2,1.4,9],["plant",16.2,1,1.5,8.4],["table",13.4,10.2,2.4,1.2]],
      garden: [["rug",9.6,3.6,8.2,6],["table",10.1,3.9,1.4,1.4],["table",11.8,5,1.4,1.4],["table",13.6,6.1,1.4,1.4],["table",15.3,7.2,1.4,1.4],["plant",0.3,1.8,1.5,9.6],["plant",1.9,10.1,14.3,1.3],["seat",1.9,3,1.7,6.9],["table",4.2,5.4,2,2],["seat",6.5,5.7,1.4,1.4],["plant",14.9,3.7,3.1,2.4]],
      swing: [["seat",2,5,6.4,3.9],["seat",11,4.6,2.2,6],["seat",14,4.6,2.2,6],["plant",0.3,1.8,1.3,3.6],["plant",16.8,1,1,8.6],["plant",3,10.3,5,1.1]],
      bare: [],
    },
  };
  /* How the menu groups the choices */
  const groups = { Furniture: ["layout", "fabric", "finish"], "Bed wall": ["accent", "accentColor"], Room: ["floor", "wall", "pillars", "bath"], Veranda: ["veranda"] };
  const styles = {
    1: { name: "Hill classic", layout: "classic", veranda: "tea", floor: "oak", accent: "low", pillars: "concrete", accentColor: "timber", wall: "ivory", bath: "terracotta", fabric: "teal", finish: "oak" },
    2: { name: "Fibre glow", layout: "lounge", veranda: "lounge", floor: "smoked", accent: "fluted", pillars: "flush", accentColor: "walnut", wall: "clay", bath: "green", fabric: "rust", finish: "smoked" },
    3: { name: "Indigo dusk", layout: "family", veranda: "fire", floor: "slate", accent: "panels", pillars: "flush", accentColor: "indigo", wall: "mist", bath: "indigo", fabric: "indigo", finish: "walnut" },
    4: { name: "Golden bronze", layout: "stagger", veranda: "lounge", floor: "gloss", accent: "wave", pillars: "flush", accentColor: "bronze", wall: "champagne", bath: "bronze", fabric: "gold", finish: "bronze" },
    5: { name: "Forest calm", layout: "platform", veranda: "garden", floor: "pale", accent: "fluted", pillars: "flush", accentColor: "green", wall: "sage", bath: "sand", fabric: "moss", finish: "pale" },
    6: { name: "Rose terracotta", layout: "window", veranda: "swing", floor: "terrazzo", accent: "panels", pillars: "flush", accentColor: "terracotta", wall: "blush", bath: "brick", fabric: "plum", finish: "walnut" },
  };
  return { parts, styles, plans, groups };
})();
