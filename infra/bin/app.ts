import { fileURLToPath } from "node:url";
import { App } from "aws-cdk-lib";
import { WebStack } from "../lib/web-stack.js";

const app = new App();

new WebStack(app, "AwsContextDemoWeb", {
  assetPath: fileURLToPath(new URL("../../web/out", import.meta.url)),
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? "us-east-1",
  },
});
