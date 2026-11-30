// Blacktide — A Pirate's Fortune: the message feed.
// One file, one job: the lines of news the captain reads at the bottom of
// the screen — sails sighted, ships sunk, gold salvaged.

/** Add a line to the message feed, newest last. */
export function addMessage(game, text) {
  game.messages.push({ text, t: game.world.time });
  if (game.messages.length > 12) game.messages.shift();
}
