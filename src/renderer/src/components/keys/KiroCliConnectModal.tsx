import { message, Modal, Space, Button, Segmented } from 'antd'
import { useCell, useDerived, useTaskEffect } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import I18nT from '@/i18n/I18nT'
import './KiroCliConnectModal.css'
import {
  CheckCircleFilled,
  CopyOutlined,
  DeleteOutlined,
  ExportOutlined,
  ThunderboltOutlined
} from '@ant-design/icons'
import { getPrivacy } from '@/utils/privacy'
import { displayKey as maskedKey } from '@/utils/display'
import { t } from '@/i18n'
import type { KiroCliEnvStatus } from '@shared/types'

/** macOS 默认 zsh，Linux 发行版大多默认 bash */
type Shell = 'zsh' | 'bash' | 'powershell' | 'cmd'

type Props = {
  open: boolean

  /** 完整 Key：用于写入与复制，界面上展示的是 displayKey */
  apiKey: string

  /** 按隐私设置处理过的 Key，用于展示 */
  displayKey: string
  onOpenChange: (value: boolean) => void
}

const DOC_URL = 'https://kiro.dev/docs/getting-started/authentication/#use-the-api-key'

/** 每种写法写到了哪里、怎么撤掉 */
const SHELL_HINT: Record<Shell, string> = {
  get zsh() {
    return t('keysUi.cliHintZsh')
  },
  get bash() {
    return t('keysUi.cliHintBash')
  },
  get powershell() {
    return t('keysUi.cliHintPowershell')
  },
  get cmd() {
    return t('keysUi.cliHintCmd')
  }
}

export default observer(function KiroCliConnectModal(props: Props) {
  const { maskKey } = getPrivacy()

  const isWindows = /win/i.test(navigator.platform)
  const isMac = /mac/i.test(navigator.platform)

  // 一键写入

  const env = useCell<KiroCliEnvStatus | null>(null)
  const busy = useCell<'' | 'write' | 'remove'>('')
  async function loadStatus(): Promise<void> {
    const res = await window.api.getKiroCliEnv()
    env.value = res.success && res.data ? res.data : null
  }

  /** 当前写着的是不是这张卡片的 Key */
  const writtenThis = useDerived(() => env.value?.value === props.apiKey, [props.apiKey])
  const writtenOther = useDerived(() => !!env.value?.value && !writtenThis.value, [props.apiKey])
  const otherLabel = useDerived(() => (env.value?.value ? maskedKey(env.value.value, maskKey('apiKey')) : ''))
  async function writeEnv(): Promise<void> {
    busy.value = 'write'
    const res = await window.api.writeKiroCliEnv(props.apiKey)
    busy.value = ''
    if (!res.success || !res.data) {
      message.error(
        t('keysUi.cliWriteFailed', {
          error: res.error || t('keysUi.unknownError')
        })
      )
      return
    }
    env.value = res.data
    message.success(t('keysUi.cliWrittenDone'))
  }
  async function removeEnv(): Promise<void> {
    busy.value = 'remove'
    const res = await window.api.removeKiroCliEnv()
    busy.value = ''
    if (!res.success || !res.data) {
      message.error(
        t('keysUi.cliRemoveFailed', {
          error: res.error || t('keysUi.unknownError')
        })
      )
      return
    }
    env.value = res.data
    message.success(t('keysUi.cliRemoved'))
  }

  // 手动设置

  const defaultShell = (): Shell => (isWindows ? 'powershell' : isMac ? 'zsh' : 'bash')
  const shell = useCell<Shell>(defaultShell)
  useTaskEffect(() => {
    if (!props.open) return
    shell.value = defaultShell()
    void loadStatus()
  }, [props.open])

  /**
   * 持久化写法：写进启动文件 / 用户环境变量，以后新开的终端都生效；
   * 第二行顺带让当前这个窗口也立刻生效，不用重开。
   * 同一份命令两种形态：展示用（可能打码）与复制用（完整 Key）。
   */
  function command(key: string, kind: Shell): string {
    switch (kind) {
      case 'zsh':
        return `echo 'export KIRO_API_KEY=${key}' >> ~/.zshrc\nsource ~/.zshrc`
      case 'bash':
        return `echo 'export KIRO_API_KEY=${key}' >> ~/.bashrc\nsource ~/.bashrc`
      case 'powershell':
        return (
          `[Environment]::SetEnvironmentVariable('KIRO_API_KEY', '${key}', 'User')\n` +
          `$env:KIRO_API_KEY = '${key}'`
        )
      case 'cmd':
        // setx 只影响以后新开的窗口，当前窗口再 set 一次
        return `setx KIRO_API_KEY ${key}\nset KIRO_API_KEY=${key}`
    }
  }

  const shown = useDerived(() => command(props.displayKey, shell.value), [props.displayKey])
  function copyCommand(): void {
    window.api.writeClipboard(command(props.apiKey, shell.value))
    message.success(t('keysUi.cliCommandCopied'))
  }
  function openDoc(): void {
    window.api.openExternal(DOC_URL)
  }
  return (
    <Modal
      className="kiro-cli-connect-modal"
      open={props.open}
      title={t('keysUi.cliTitle')}
      centered
      width={640}
      footer={null}
      onCancel={() => {
        props.onOpenChange(false)
      }}
    >
      <p className="lead">
        <I18nT keypath="keysUi.cliLead" components={{ env: <code>KIRO_API_KEY</code> }} />
      </p>
      <section className="block">
        <div className="block-head">
          <span className="block-title">{t('keysUi.cliAutoTitle')}</span>
          <span className="muted">{isWindows ? t('keysUi.cliAutoDescWindows') : t('keysUi.cliAutoDescUnix')}</span>
        </div>
        <div className="env-state">
          {writtenThis.value ? (
            <>
              <CheckCircleFilled className="ok" />
              <span>{t('keysUi.cliWrittenThis')}</span>
            </>
          ) : writtenOther.value ? (
            <span className="warn">
              <I18nT
                keypath="keysUi.cliWrittenOther"
                components={{ key: <span className="mono">{otherLabel.value}</span> }}
              />
            </span>
          ) : (
            <span className="muted">{t('keysUi.cliNotWritten')}</span>
          )}
        </div>
        {env.value?.locations.length ? (
          <div className="locations muted">
            {env.value.locations.map((loc) => (
              <div key={loc} className="mono">
                {loc}
              </div>
            ))}
          </div>
        ) : null}
        <Space size={10} className="block-actions">
          <Button
            type="primary"
            loading={busy.value === 'write'}
            disabled={writtenThis.value || busy.value === 'remove'}
            icon={<ThunderboltOutlined />}
            onClick={() => writeEnv()}
          >
            {writtenOther.value ? t('keysUi.cliReplace') : t('keysUi.cliWrite')}
          </Button>
          {env.value?.managed ? (
            <Button
              danger
              loading={busy.value === 'remove'}
              disabled={busy.value === 'write'}
              icon={<DeleteOutlined />}
              onClick={() => removeEnv()}
            >
              {t('keysUi.cliRemove')}
            </Button>
          ) : null}
        </Space>
        <div className="hint muted">
          {isWindows ? t('keysUi.cliReopenHintWindows') : t('keysUi.cliReopenHintUnix')}
        </div>
      </section>
      <section className="block">
        <div className="block-head">
          <span className="block-title">{t('keysUi.cliManualTitle')}</span>
          <span className="muted">{t('keysUi.cliManualDesc')}</span>
        </div>
        <Segmented<Shell>
          value={shell.value}
          size="small"
          options={[
            {
              label: t('keysUi.cliShellZsh'),
              value: 'zsh'
            },
            {
              label: t('keysUi.cliShellBash'),
              value: 'bash'
            },
            {
              label: 'PowerShell',
              value: 'powershell'
            },
            {
              label: 'cmd',
              value: 'cmd'
            }
          ]}
          onChange={(event) => {
            shell.value = event
          }}
        />
        <div className="cmd-box">
          <pre className="mono">{shown.value}</pre>
          <Button size="small" icon={<CopyOutlined />} className="cmd-copy" onClick={() => copyCommand()}>
            {t('common.copy')}
          </Button>
        </div>
        <div className="hint muted">{SHELL_HINT[shell.value]}</div>
      </section>
      <ul className="notes muted">
        <li>
          <I18nT
            keypath="keysUi.cliNoteNonInteractive"
            components={{ cmd: <code>kiro-cli chat --no-interactive</code> }}
          />
        </li>
        <li>
          <I18nT
            keypath="keysUi.cliNoteLoggedIn"
            components={{ login: <code>kiro-cli login</code>, whoami: <code>kiro-cli whoami</code> }}
          />
        </li>
        <li>{t('keysUi.cliNotePlans')}</li>
        <li>{t('keysUi.cliNotePlaintext')}</li>
      </ul>
      <div className="footer">
        <Button type="link" size="small" icon={<ExportOutlined />} className="doc-link" onClick={() => openDoc()}>
          {t('keysUi.cliViewDocs')}
        </Button>
        <Button
          onClick={() => {
            props.onOpenChange(false)
          }}
        >
          {t('common.close')}
        </Button>
      </div>
    </Modal>
  )
})
