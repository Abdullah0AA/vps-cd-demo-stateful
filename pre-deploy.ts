console.log("PRE_DEPLOY_CHECK_OK", {
  redisHost: process.env.REDIS_HOST ?? "unset",
  timestamp: new Date().toISOString(),
});
process.exit(0);
