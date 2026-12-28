# StorageLab 代码阅读地图

StorageLab 只有 Electron 运行时。界面和领域规则在 `src/`，文件、网络、凭证和 SQLite 留在 `electron/`。修改功能时从一次用户操作开始阅读，避免直接从供应商 SDK 反推页面状态。

## 新建连接并打开对象

1. `src/components/ConnectionDialog.vue` 管理草稿、字段顺序、校验和保存状态。`src/domain/connection.js` 只处理可序列化的连接快照、厂商能力和默认值，不访问 Electron。
2. `src/composables/useWorkbench.js` 拥有当前连接、对象列表、详情和刷新代次。连接切换先使旧请求失效，再接纳新连接的列表、属性和预览结果。
3. `src/runtime/bridge.js` 将页面请求限制为公开的 runtime 方法，并把异常转换为结构化错误。`electron/preload.cjs` 只暴露 `invoke` 与变更监听，`electron/ipc.js` 负责来源、方法和参数边界。
4. `electron/service.js` 组合连接、对象操作、任务和持久化服务。公共 S3 语义位于 `electron/s3/`，OSS、OBS、COS、TOS 等厂商 SDK 位于 `electron/providers/`。适配器负责请求参数、响应字段和错误转换，不把 SDK 对象传入 renderer。
5. 对象浏览通过 `electron/s3/operations.js`、`versions.js` 和 `mutations.js` 执行。原始 Key、prefix 和 opaque cursor 原样保留，页面导航只在展示边界移除一层路径。

OSS 的 `electron/providers/oss.js` 负责 SDK client、请求映射、下载流、空闲超时、取消和销毁。纯响应归一化位于
`electron/providers/oss/responseMapping.js`，共享响应头名称位于
`electron/providers/oss/schema.js`，XML/数组 helper 位于
`electron/providers/oss/encoding.js`。响应映射不能接管 stream 或连接资源，下载生命周期必须继续沿 `send()` 的清理路径阅读。

## 上传、下载和目录交付

`src/components/TaskCenter.vue` 展示任务快照，`src/composables/useDirectoryDelivery.js` 管理目录批次的预览、执行、导出和刷新。后台流程由 `electron/transfers/queue.js` 调度：

1. `upload.js` / `download.js` 负责单文件流和最终结果。
2. `resumable-upload.js` 与 `resume-service.js` 负责分片、checkpoint、重新授权和恢复身份。
3. `directory-plan.js` / `directory-service.js` 负责目录预览、批次清单和有界并发。
4. `integrity.js` 负责字节数与摘要核验，不能把 ETag 当作内容摘要。

任务捕获连接配置和凭证上下文。取消、重试、连接移除和应用退出都要经过同一个资源所有者，迟到结果不能更新新的连接或新的任务。

## 凭证、存储和应用生命周期

- `electron/store.js` 维护 schema 迁移、连接配置、任务和历史。
- `electron/vault.js` 负责操作系统安全存储，禁止明文降级。
- `electron/main.js` 负责单实例、窗口和退出清理。
- `electron/safe-export.js` 负责符号链接/硬链接保护和原子文件替换。
- `src/domain/datetime.js`、`file-size.js` 和 `errors.js` 是页面可复用的纯格式化与错误入口。

数据库迁移先在隔离旧库上验证成功、回滚、历史兼容和密钥可读性。数据目录、连接凭证和任务文件不与其它 Tool 共享。

## 修改入口与测试

| 需求 | 先读 | 主要验证 |
| --- | --- | --- |
| 连接表单/厂商能力 | `ConnectionDialog.vue`、`domain/connection.js`、`domain/providers.js` | `tests/connection*.test.js`、UI 连接表单 |
| 对象浏览/版本/标签 | `ObjectBrowser.vue`、`ObjectVersionsDialog.vue`、`ObjectTags.vue`、`electron/s3/` | `tests/object-*.test.js`、对象浏览 UI |
| 上传下载/续传 | `TaskCenter.vue`、`electron/transfers/` | `tests/*upload*`、`tests/*download*`、目录交付测试 |
| IPC/凭证/文件安全 | `runtime/bridge.js`、`preload.cjs`、`ipc.js`、`vault.js`、`safe-export.js` | IPC 边界、隔离路径和原生测试 |
| 任务恢复/应用退出 | `service.js`、`store.js`、`main.js` | 任务文件、重启恢复和原生 Electron 测试 |

运行 `npm test`、`npm run build` 和 `npm run test:ui`。真实 MinIO 测试必须使用隔离桶和隔离 userData。Windows/Linux 安装包与实体对象存储验收另行记录。
