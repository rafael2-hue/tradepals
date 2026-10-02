const config = {
  plugins: {
    "@tailwindcss/postcss": {},
    // Older Safari (iPads that can't update past iOS 15.3) ignores everything inside
    // @layer, which left the site unstyled there. This flattens the layers into plain
    // CSS with the same cascade order, so those browsers get the styles too.
    "@csstools/postcss-cascade-layers": {},
  },
};

export default config;
