import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { App } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { WebStack } from "../lib/web-stack.js";

function fakeOut() {
  const dir = mkdtempSync(join(tmpdir(), "out-"));
  mkdirSync(join(dir, "_next/static"), { recursive: true });
  writeFileSync(join(dir, "index.html"), "<html></html>");
  writeFileSync(join(dir, "_next/static/a.js"), "");
  return dir;
}

const template = () => Template.fromStack(new WebStack(new App(), "Test", { assetPath: fakeOut() }));

describe("WebStack", () => {
  it("バケットは非公開・暗号化・SSL 必須", () => {
    const t = template();
    t.hasResourceProperties("AWS::S3::Bucket", {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      BucketEncryption: Match.objectLike({}),
    });
    t.hasResourceProperties("AWS::S3::BucketPolicy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({ Effect: "Deny", Condition: { Bool: { "aws:SecureTransport": "false" } } }),
        ]),
      },
    });
  });

  it("CloudFront は OAC 経由・HTTPS へリダイレクト・URI 書き換え関数つき", () => {
    const t = template();
    t.resourceCountIs("AWS::CloudFront::OriginAccessControl", 1);
    t.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({
        DefaultRootObject: "index.html",
        DefaultCacheBehavior: Match.objectLike({
          ViewerProtocolPolicy: "redirect-to-https",
          FunctionAssociations: [Match.objectLike({ EventType: "viewer-request" })],
        }),
        CustomErrorResponses: Match.arrayWith([Match.objectLike({ ErrorCode: 403, ResponsePagePath: "/404.html" })]),
      }),
    });
  });

  it("web/out がなければ分かりやすいエラーにする", () => {
    expect(() => new WebStack(new App(), "X", { assetPath: "/nope" })).toThrow(/npm run build/);
  });
});

describe("rewrite.js", () => {
  it("ディレクトリと拡張子なしのパスを index.html に書き換える", () => {
    const src = readFileSync(new URL("../lib/rewrite.js", import.meta.url), "utf8");
    const handler = new Function(`${src}; return handler;`)() as (e: unknown) => { uri: string };
    const r = (uri: string) => handler({ request: { uri } }).uri;
    expect(r("/")).toBe("/index.html");
    expect(r("/trace/")).toBe("/trace/index.html");
    expect(r("/trace")).toBe("/trace/index.html");
    expect(r("/mockServiceWorker.js")).toBe("/mockServiceWorker.js");
    expect(r("/_next/static/chunks/a.js")).toBe("/_next/static/chunks/a.js");
  });
});
