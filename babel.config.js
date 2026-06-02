// Source - https://stackoverflow.com/a/59481773
// Posted by Natan Williams
// Retrieved 2026-06-02, License - CC BY-SA 4.0

//babel.config.js
// module.exports = {presets: ['@babel/preset-env']}

export default {
  presets: [['@babel/preset-env', { targets: { node: 'current' } }]],
};
