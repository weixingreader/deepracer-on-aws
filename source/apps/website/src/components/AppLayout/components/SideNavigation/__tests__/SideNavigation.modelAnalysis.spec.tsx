// 本地定制的测试：左侧菜单中的「模型分析工具」入口。
// 单独成文件，避免与上游的 SideNavigation.spec.tsx 产生 rebase 冲突。

import { render, screen, waitFor } from '@testing-library/react';
import { fetchAuthSession } from 'aws-amplify/auth';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom';
import { vi } from 'vitest';

import SideNavigation, { MODEL_ANALYSIS_PATH } from '../SideNavigation';

vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useLocation: vi.fn(),
    useNavigate: vi.fn(),
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: vi.fn().mockReturnValue({
    t: (key: string) => key,
  }),
}));

/** 模拟指定用户组的登录状态 */
const mockGroups = (groups: string[]) => {
  (fetchAuthSession as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
    tokens: { accessToken: { payload: { 'cognito:groups': groups } } },
  });
};

const renderNavigation = () =>
  render(
    <BrowserRouter>
      <SideNavigation />
    </BrowserRouter>,
  );

describe('SideNavigation — 模型分析工具入口（本地定制）', () => {
  const mockNavigate = vi.fn();
  const originalLocation = window.location;
  const mockAssign = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (useLocation as unknown as ReturnType<typeof vi.fn>).mockReturnValue({ pathname: '/' });
    (useNavigate as unknown as ReturnType<typeof vi.fn>).mockReturnValue(mockNavigate);
    (useTranslation as unknown as ReturnType<typeof vi.fn>).mockReturnValue({ t: (key: string) => key });
    // jsdom 的 location.assign 不可直接 spy，替换为可观察的对象
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, assign: mockAssign },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });

  it('学员可以看到入口', async () => {
    mockGroups(['dr-racers']);
    renderNavigation();

    expect(await screen.findByText('breadcrumbs.modelAnalysis')).toBeInTheDocument();
  });

  it('管理员可以看到入口', async () => {
    mockGroups(['dr-admins']);
    renderNavigation();

    expect(await screen.findByText('breadcrumbs.modelAnalysis')).toBeInTheDocument();
  });

  it('没有模型权限的角色（解说员）看不到入口', async () => {
    mockGroups(['dr-commentators']);
    renderNavigation();

    // 等菜单完成加载后再断言入口不存在
    await waitFor(() => expect(fetchAuthSession).toHaveBeenCalled());
    expect(screen.queryByText('breadcrumbs.modelAnalysis')).not.toBeInTheDocument();
  });

  it('点击入口时整页跳转到独立应用，不走站内路由', async () => {
    mockGroups(['dr-racers']);
    renderNavigation();

    (await screen.findByText('breadcrumbs.modelAnalysis')).click();

    expect(mockAssign).toHaveBeenCalledWith(MODEL_ANALYSIS_PATH);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('入口地址指向 /analysis/index.html（目录地址会被 CloudFront 回退到主站首页）', () => {
    expect(MODEL_ANALYSIS_PATH).toBe('/analysis/index.html');
  });
});
