// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: Apache-2.0

import CloudscapeSideNavigation, { SideNavigationProps } from '@cloudscape-design/components/side-navigation';
import { UserGroups } from '@deepracer-indy/typescript-client';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import { PageId } from '#constants/pages.js';
import { useAppNavigate } from '#hooks/useAppNavigate';
import { getUserGroups } from '#utils/authUtils.js';
import { getPageBasePath, getPath } from '#utils/pageUtils.js';

import {
  getAdminNavigationItems,
  getDeviceManagementNavigationItems,
  getModelManagementNavigationItems,
  getRaceManagementNavigationItems,
} from './itemsUtils.js';
import { useVersionCheck } from '../../../../hooks/useVersionCheck.js';
import VersionAlert from '../VersionAlert/VersionAlert.js';

// 本地定制：模型分析工具是独立部署在同域 /analysis/ 下的静态应用，不属于本站路由，
// 点击时需要浏览器整页跳转，不能交给前端路由处理。
export const MODEL_ANALYSIS_PATH = '/analysis/index.html';

const SideNavigation = () => {
  const { pathname } = useLocation();
  const navigate = useAppNavigate();
  const { t } = useTranslation(['common', 'navigation']);

  const [userGroups, setUserGroups] = useState<UserGroups[]>([]);

  useEffect(() => {
    const getUserGroupsFn = async () => {
      const groups = await getUserGroups();
      setUserGroups(groups);
    };

    void getUserGroupsFn();
  }, []);

  const isAdmin = userGroups.includes(UserGroups.ADMIN);
  const isFacilitator = userGroups.includes(UserGroups.RACE_FACILITATORS);
  const isRacer = userGroups.includes(UserGroups.RACERS);
  const canViewModels = isAdmin || isFacilitator || isRacer;

  // Get started and Your models are only relevant to roles that can train/manage models —
  // Commentators and Registration Managers have no model-training relationship.
  const baseNavigationItems: SideNavigationProps.Item[] = canViewModels
    ? [
        {
          type: 'section',
          text: t('sections.learningAndModels', { ns: 'navigation' }),
          items: [
            {
              type: 'link',
              text: t(`breadcrumbs.${PageId.GET_STARTED}`, { ns: 'navigation' }),
              href: getPath(PageId.GET_STARTED),
            },
            {
              type: 'link',
              text: t(`breadcrumbs.${PageId.MODELS}`, { ns: 'navigation' }),
              href: getPath(PageId.MODELS),
            },
            {
              type: 'link',
              text: t('breadcrumbs.modelAnalysis', { ns: 'navigation' }),
              href: MODEL_ANALYSIS_PATH,
            },
          ],
        },
      ]
    : [];

  const { data: versionData } = useVersionCheck({ enabled: isAdmin });

  return (
    <div>
      <CloudscapeSideNavigation
        activeHref={getPageBasePath(pathname)}
        header={{ href: getPath(PageId.HOME), text: t('serviceName', { ns: 'common' }) }}
        onFollow={(e) => {
          e.preventDefault();
          if (e.detail.href === MODEL_ANALYSIS_PATH) {
            // 独立应用，整页跳转
            window.location.assign(MODEL_ANALYSIS_PATH);
            return;
          }
          navigate(e.detail.href);
        }}
        items={[
          ...baseNavigationItems,
          ...getRaceManagementNavigationItems(userGroups, t),
          ...getDeviceManagementNavigationItems(userGroups, t),
          ...getModelManagementNavigationItems(userGroups, t),
          ...getAdminNavigationItems(userGroups, t),
        ]}
      />
      {isAdmin && (
        <VersionAlert latestVersion={versionData?.latestVersion} isNewestVersion={versionData?.isNewestVersion} />
      )}
    </div>
  );
};

export default SideNavigation;
