import React from 'react'
import ReactDOM from 'react-dom/client'
import { FocusBar } from './FocusBar'
import { initializeUiPreview } from './ui-preview'
import { DockPreview } from './DockPreview'
import './styles.css'

const dockPreview = import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview') === 'dock'
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('preview') && !window.focusControls)
  initializeUiPreview()

function BrowserPreview() {
  return (
    <main className="browser-preview">
      <div className="browser-preview-content">
        <span className="browser-preview-label">Dayweave</span>
        <h1>从悬浮条开始安排一天</h1>
        <p>
          请双击 Dayweave 文件夹中 scripts 目录下的 <strong>Open Dayweave.cmd</strong> 启动桌面应用。
        </p>
        <p>点一下悬浮卡片查看详情，点击日历图标展开时间表。</p>
      </div>
    </main>
  )
}
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {window.focusControls ? (
      dockPreview ? (
        <DockPreview>
          <FocusBar />
        </DockPreview>
      ) : (
        <FocusBar />
      )
    ) : (
      <BrowserPreview />
    )}
  </React.StrictMode>
)
