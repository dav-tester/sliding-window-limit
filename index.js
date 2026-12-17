'use strict';

const limiter = require('./lib/limiter');

function applyDefaults(next) {
  limiter.configure(next);
}

module.exports = {
  createLimiter: limiter.createLimiter,
  getDefaults: limiter.getDefaults,
};

require('./lib/sync').init(applyDefaults);
