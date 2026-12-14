// 本地定制的测试：网站发布时不得清理 analysis/*（独立部署的模型分析工具）。
// 单独成文件，避免与上游测试文件产生 rebase 冲突。搭建方式与 website.cacheBehavior.spec.ts 相同。

import { App, RemovalPolicy, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { Bucket } from 'aws-cdk-lib/aws-s3';
import { Source } from 'aws-cdk-lib/aws-s3-deployment';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { TEST_NAMESPACE } from '../../../constants/testConstants.js';
import { StaticWebsite } from '../website.js';

describe('StaticWebsite — analysis/* 不被发布清理（本地定制）', () => {
  let template: Template;
  let originalAsset: typeof Source.asset;

  beforeAll(() => {
    // 必须在构造 StaticWebsite 之前替换 Source.asset：CI 中没有构建好的 website/dist
    originalAsset = Source.asset;
    const app = new App();
    const stack = new Stack(app, 'TestStack', { env: { region: 'us-east-1' } });
    const mockSourceBucket = new Bucket(stack, 'MockSourceBucket');
    Source.asset = vi.fn().mockImplementation(() => ({
      bind: vi.fn().mockReturnValue({ bucket: mockSourceBucket, zipObjectKey: 'mock-key' }),
    })) as typeof Source.asset;

    const modelStorageBucket = new Bucket(stack, 'TestModelStorageBucket', {
      bucketName: 'test-model-storage-bucket',
      removalPolicy: RemovalPolicy.DESTROY,
    });
    const uploadBucket = new Bucket(stack, 'TestUploadBucket', {
      bucketName: 'test-upload-bucket',
      removalPolicy: RemovalPolicy.DESTROY,
    });
    new StaticWebsite(stack, 'TestStaticWebsite', {
      apiEndpointUrl: 'https://api.example.com',
      identityPoolId: 'us-east-1:12345678-1234-1234-1234-123456789012',
      userPoolId: 'us-east-1_ABCDEFGHI',
      userPoolClientId: 'abcdefghijklmnopqrstuvwxyz',
      modelStorageBucket,
      uploadBucket,
      namespace: TEST_NAMESPACE,
      solutionVersion: 'v1.0.0',
    });
    template = Template.fromStack(stack);
  });

  afterAll(() => {
    Source.asset = originalAsset;
  });

  it('网站发布的清理例外中包含 analysis/*，同时保留上游原有的 public/leaderboards/*', () => {
    const deployments = Object.values(template.findResources('Custom::CDKBucketDeployment'));
    const websiteDeployment = deployments.find((resource) =>
      (resource.Properties?.Exclude as string[] | undefined)?.includes('public/leaderboards/*'),
    );

    expect(websiteDeployment).toBeDefined();
    expect(websiteDeployment?.Properties?.Exclude).toEqual(
      expect.arrayContaining(['public/leaderboards/*', 'analysis/*']),
    );
  });
});
