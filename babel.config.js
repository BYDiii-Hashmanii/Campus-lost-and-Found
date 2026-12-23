const fs = require('node:fs');
const { parseEnv } = require('node:util');
const path = require('node:path');

const file = path.join(__dirname, '.env');
const env = fs.existsSync(file) ? parseEnv(fs.readFileSync(file, 'utf8')) : {};
const apiUrl = process.env.EXPO_PUBLIC_API_URL || env.EXPO_PUBLIC_API_URL || '';

// React Native CLI needs the public API address at bundle time.
module.exports = {
    presets: ['module:@react-native/babel-preset'],
    plugins:
        process.env.NODE_ENV === 'test'
            ? []
            : [
                  ({ types }) => ({
                      visitor: {
                          MemberExpression(node) {
                              if (node.matchesPattern('process.env.EXPO_PUBLIC_API_URL')) {
                                  node.replaceWith(types.stringLiteral(apiUrl));
                              }
                          },
                      },
                  }),
              ],
};
