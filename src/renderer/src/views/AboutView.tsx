import { version as reactVersion } from 'react'
import { Space, Button, Card, Descriptions, Avatar, Modal, Spin, version as antdVersion } from 'antd'
import { useDerived, useCell } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './AboutView.css'
import {
  CheckCircleFilled,
  CheckOutlined,
  CloseCircleFilled,
  CommentOutlined,
  GithubOutlined,
  HeartFilled,
  HistoryOutlined,
  InfoCircleFilled,
  SyncOutlined,
  ThunderboltFilled
} from '@ant-design/icons'
import ChangelogModal from '@/components/common/ChangelogModal'
import { getSettingsStore } from '@/stores/settings'
import { getUpdateStore } from '@/stores/update'
import { t } from '@/i18n'
import kiroLogo from '@/assets/kiro-logo.png'
import qqGroup from '@/assets/qq-group.jpg'
import authorAvatar from '@/assets/author_avatar.jpg'
import sponsorWechat from '@/assets/sponsor_wechat.jpg'
import sponsorAlipay from '@/assets/sponsor_alipay.jpg'

/** 本项目仓库地址，头部按钮与检查更新指向同一个仓库 */
const REPO_URL = 'https://github.com/lucks-cloud/kiro-manager-lite'

export default observer(function AboutView() {
  const settingsStore = getSettingsStore()
  const updateStore = getUpdateStore()
  const info = useDerived(() => settingsStore.appInfo)

  // 检查更新
  const checking = useDerived(() => updateStore.checking)
  const checkResult = useDerived(() => updateStore.result)
  const checkOpen = useCell(false)
  const checkError = useCell('')
  const groupOpen = useCell(false)
  const changelogOpen = useCell(false)

  /** 手动检查始终访问 GitHub；先打开状态弹窗，再在弹窗中呈现最终结果。 */
  async function checkUpdate(): Promise<void> {
    if (checking.value) return
    checkError.value = ''
    checkOpen.value = true
    const response = await updateStore.checkNow()
    if (response.error) {
      checkError.value = response.error
      return
    }
    // 发现新版本时关闭状态弹窗，由全局 UpdateAvailableModal 接管更新详情。
    if (response.data?.hasUpdate) checkOpen.value = false
    else if (!response.data) checkError.value = t('app.aboutCheckEmpty')
  }
  function manualUpdate(): void {
    checkOpen.value = false
    open(REPO_URL)
  }

  /** 关于页展示的功能清单，按应用的模块顺序排列 */
  const features = useDerived(() => [
    {
      name: t('app.featureAccountsName'),
      desc: t('app.featureAccountsDesc')
    },
    {
      name: t('app.featureKeysName'),
      desc: t('app.featureKeysDesc')
    },
    {
      name: t('app.featureGroupsName'),
      desc: t('app.featureGroupsDesc')
    },
    {
      name: t('app.featureQuickLoginName'),
      desc: t('app.featureQuickLoginDesc')
    },
    {
      name: t('app.featureRefreshName'),
      desc: t('app.featureRefreshDesc')
    },
    {
      name: t('app.featureChatTestName'),
      desc: t('app.featureChatTestDesc')
    },
    {
      name: t('app.featureSubscriptionName'),
      desc: t('app.featureSubscriptionDesc')
    },
    {
      name: t('app.featureProxyName'),
      desc: t('app.featureProxyDesc')
    },
    {
      name: t('app.featureClientsName'),
      desc: t('app.featureClientsDesc')
    },
    {
      name: t('app.featureGatewayName'),
      desc: t('app.featureGatewayDesc')
    },
    {
      name: t('app.featureUsageName'),
      desc: t('app.featureUsageDesc')
    },
    {
      name: t('app.featureImportExportName'),
      desc: t('app.featureImportExportDesc')
    },
    {
      name: t('app.featureToolsName'),
      desc: t('app.featureToolsDesc')
    },
    {
      name: t('app.featurePrivacyName'),
      desc: t('app.featurePrivacyDesc')
    },
    {
      name: t('app.featureLogsName'),
      desc: t('app.featureLogsDesc')
    },
    {
      name: t('app.featureSettingsName'),
      desc: t('app.featureSettingsDesc')
    },
    {
      name: t('app.featureUpdateName'),
      desc: t('app.featureUpdateDesc')
    },
    {
      name: t('app.featureDesktopName'),
      desc: t('app.featureDesktopDesc')
    }
  ])

  const author = {
    name: 'lucks-cloud',
    url: 'https://github.com/lucks-cloud',
    avatar: authorAvatar
  }
  const sponsors = useDerived(() => [
    {
      label: t('app.sponsorWechat'),
      image: sponsorWechat
    },
    {
      label: t('app.sponsorAlipay'),
      image: sponsorAlipay
    }
  ])

  /** 致谢的开源项目：名称点击跳转 GitHub */
  const credits = useDerived(() => [
    {
      name: 'Kiro-account-manager',
      url: 'https://github.com/chaogei/Kiro-account-manager',
      desc: t('app.creditAccountManager')
    },
    {
      name: 'Kiro-Go',
      url: 'https://github.com/Quorinex/Kiro-Go',
      desc: t('app.creditKiroGo')
    },
    {
      name: 'kiro.rs',
      url: 'https://github.com/hank9999/kiro.rs',
      desc: t('app.creditKiroRs')
    },
    {
      name: 'new-api',
      url: 'https://github.com/QuantumNous/new-api',
      desc: t('app.creditNewApi')
    },
    {
      name: 'sub2api',
      url: 'https://github.com/touwaeriol/sub2api',
      desc: t('app.creditSub2api')
    },
    {
      name: 'Kiro',
      url: 'https://github.com/kirodotdev/Kiro',
      desc: t('app.creditKiro')
    }
  ])
  function open(url: string): void {
    void window.api.openExternal(url)
  }
  return (
    <div className="about-view">
      <section className="hero">
        <span className="hero-blob hero-blob-a" />
        <span className="hero-blob hero-blob-b" />
        <div className="hero-main">
          <img src={kiroLogo} alt="Kiro Manager Lite" className="hero-logo" />
          <h2 className="hero-title">Kiro Manager Lite</h2>
          <p className="hero-version muted">
            {t('app.aboutVersion', {
              version: info.value?.version || '-'
            })}
          </p>
          <Space size={12} wrap style={{ justifyContent: 'center' }}>
            <Button loading={checking.value} icon={<SyncOutlined />} onClick={() => checkUpdate()}>
              {t('app.aboutCheckUpdate')}
            </Button>
            <Button
              icon={<CommentOutlined />}
              onClick={() => {
                groupOpen.value = true
              }}
            >
              {t('app.aboutJoinGroup')}
            </Button>
            <Button
              icon={<GithubOutlined />}
              onClick={() => {
                open(REPO_URL)
              }}
            >
              GitHub
            </Button>
            <Button
              icon={<HistoryOutlined />}
              onClick={() => {
                changelogOpen.value = true
              }}
            >
              {t('app.aboutChangelog')}
            </Button>
          </Space>
        </div>
      </section>
      <Card size="small" title={t('app.aboutVersionInfo')} style={{ marginBottom: '16px' }}>
        <Descriptions className="version-info" column={2} size="small">
          <Descriptions.Item label={t('app.aboutAppVersion')}>{info.value?.version || '-'}</Descriptions.Item>
          <Descriptions.Item label={t('app.aboutPlatform')}>{info.value?.platform || '-'}</Descriptions.Item>
          <Descriptions.Item label="Electron">{info.value?.electron || '-'}</Descriptions.Item>
          <Descriptions.Item label="Chromium">{info.value?.chrome || '-'}</Descriptions.Item>
          <Descriptions.Item label="Node">{info.value?.node || '-'}</Descriptions.Item>
          <Descriptions.Item label={t('app.aboutTechStack')}>
            <span className="tech-stack">
              <span>React {reactVersion}</span>&nbsp;· TypeScript&nbsp;· <span>Ant Design {antdVersion}</span>&nbsp;·{' '}
              <span>React Router</span>&nbsp;· MobX&nbsp;· Vite&nbsp;· Electron
            </span>
          </Descriptions.Item>
        </Descriptions>
      </Card>
      <Card
        size="small"
        title={
          <span className="card-title">
            <InfoCircleFilled className="card-title-icon" /> {t('app.aboutIntroTitle')}
          </span>
        }
        className="intro-card"
        style={{ marginBottom: '16px' }}
      >
        <p className="intro-text">{t('app.aboutSummary')}</p>
        <p className="intro-text">{t('app.aboutIntroText')}</p>
        <p className="intro-text">{t('app.aboutDataPrivacy')}</p>
      </Card>
      <Card
        size="small"
        title={
          <span className="card-title">
            <ThunderboltFilled className="card-title-icon" /> {t('app.aboutFeatures')}
          </span>
        }
        className="feature-card"
        style={{ marginBottom: '16px' }}
      >
        <ul className="feature-list">
          {features.value.map((item) => (
            <li key={item.name} className="feature-item">
              <CheckOutlined className="feature-check" />
              <span className="feature-name">{item.name}</span>
              <span className="feature-sep">{t('app.colon')}</span>
              <span className="feature-desc muted">{item.desc}</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card size="small" title={t('app.aboutAuthor')} style={{ marginBottom: '16px' }}>
        <div className="author">
          <Avatar size={56} src={author.avatar} alt={t('app.aboutAuthorAvatar')} />
          <div className="author-main">
            <div className="author-name">{author.name}</div>
            <a
              href={author.url}
              className="author-link mono"
              onClick={(event) => {
                event.preventDefault()
                open(author.url)
              }}
            >
              {author.url}
            </a>
          </div>
          <Button
            icon={<GithubOutlined />}
            onClick={() => {
              open(author.url)
            }}
          >
            {t('app.aboutGithubHome')}
          </Button>
        </div>
      </Card>
      <Card size="small" title={t('app.aboutSponsor')} style={{ marginBottom: '16px' }}>
        <p className="muted" style={{ margin: '0 0 14px' }}>
          <HeartFilled style={{ color: '#eb2f96' }} /> {t('app.aboutSponsorText')}
        </p>
        <div className="sponsor-grid">
          {sponsors.value.map((item) => (
            <div key={item.label} className="sponsor-item">
              <img
                src={item.image}
                alt={t('app.aboutSponsorQrAlt', {
                  name: item.label
                })}
                className="sponsor-qr"
              />
              <span className="sponsor-label muted">{item.label}</span>
            </div>
          ))}
        </div>
      </Card>
      <Card size="small" title={t('app.aboutCredits')} className="credits-card">
        <p className="muted" style={{ margin: '0 0 12px' }}>
          {t('app.aboutCreditsText')}
        </p>
        <ul className="feature-list">
          {credits.value.map((item) => (
            <li key={item.url} className="feature-item">
              <GithubOutlined className="feature-check" />
              <a
                href={item.url}
                className="feature-name credit-link"
                onClick={(event) => {
                  event.preventDefault()
                  open(item.url)
                }}
              >
                {item.name}
              </a>
              <span className="feature-sep">{t('app.colon')}</span>
              <span className="feature-desc muted">{item.desc}</span>
            </li>
          ))}
        </ul>
      </Card>
      {checkOpen.value ? (
        <Modal
          className="about-view-dialog"
          open={checkOpen.value}
          title={t('app.aboutCheckUpdate')}
          width={420}
          centered
          closable={!checking.value}
          keyboard={!checking.value}
          footer={
            checking.value ? (
              <span className="check-footer-loading muted">{t('app.aboutCheckingFooter')}</span>
            ) : checkError.value ? (
              <>
                <Button
                  onClick={() => {
                    checkOpen.value = false
                  }}
                >
                  {t('common.close')}
                </Button>
                <Button icon={<SyncOutlined />} onClick={() => checkUpdate()}>
                  {t('app.aboutRecheck')}
                </Button>
                <Button type="primary" icon={<GithubOutlined />} onClick={() => manualUpdate()}>
                  {t('app.aboutManualUpdate')}
                </Button>
              </>
            ) : (
              <Button
                type="primary"
                onClick={() => {
                  checkOpen.value = false
                }}
              >
                {t('app.aboutGotIt')}
              </Button>
            )
          }
          mask={{ closable: !checking.value }}
          onCancel={() => {
            checkOpen.value = false
          }}
        >
          <div aria-live="polite" className="check-result">
            {checking.value ? (
              <>
                <Spin size="large" className="check-spinner" />
                <div className="check-title">{t('app.aboutChecking')}</div>
                <div className="check-detail muted">{t('app.aboutCheckingDetail')}</div>
              </>
            ) : checkError.value ? (
              <>
                <CloseCircleFilled className="check-icon error" />
                <div className="check-title">{t('app.aboutCheckFailed')}</div>
                <div className="check-error">{checkError.value}</div>
                <div className="check-detail muted">{t('app.aboutCheckFailedDetail')}</div>
              </>
            ) : (
              <>
                <CheckCircleFilled className="check-icon ok" />
                <div className="check-title">{t('app.aboutUpToDate')}</div>
                <div className="check-detail muted">
                  {t('app.aboutCurrentVersion', {
                    version: checkResult.value?.current || info.value?.version || '-'
                  })}
                </div>
              </>
            )}
          </div>
        </Modal>
      ) : null}
      <ChangelogModal
        open={changelogOpen.value}
        repoUrl={REPO_URL}
        onOpenChange={(event) => {
          changelogOpen.value = event
        }}
      />
      <Modal
        className="about-view-dialog"
        open={groupOpen.value}
        title={t('app.aboutGroupTitle')}
        width={440}
        centered
        footer={null}
        onCancel={() => {
          groupOpen.value = false
        }}
      >
        <div className="group-box">
          <img src={qqGroup} alt={t('app.aboutGroupQrAlt')} className="group-qr" />
          <span className="muted group-tip">{t('app.aboutGroupTip')}</span>
        </div>
      </Modal>
    </div>
  )
})
