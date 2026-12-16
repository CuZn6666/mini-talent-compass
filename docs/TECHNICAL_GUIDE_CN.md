# Mini Talent Compass 中文技术指南

这份指南沿着一个实际问题展开。学生 Maya Silva 想报名 AI Engineering，管理员随后批准申请。谁生成数据库表？谁把学生和项目关联起来？如果两个人争抢最后一个名额，哪一层负责检查？

## 1. 先跑起来，再沿请求读代码

首次使用请先按 [README](../README.md#quick-start) 安装依赖并启动。以下快捷命令适用于已配置的 macOS 环境。

在仓库根目录运行 [demo 启动脚本](../demo)。它优先使用本机 `/private/tmp/mtc-node24/node_modules/.bin` 中的 Node 24，再检查当前终端的 Node 版本。系统清理临时目录后，若脚本提示找不到 Node 24，需在当前终端启用 Node 24。脚本本身不安装软件，设置仅对子进程生效。

| 操作 | 命令 |
| --- | --- |
| 启动核心应用 | `./demo` |
| 关闭核心应用 | 在启动终端按 Ctrl+C |
| 重置演示数据 | 先停止应用，执行 `./demo reset`，再刷新浏览器 |
| 启动和停止可选模型 | 在第二个终端执行 `./demo ollama`，按 Ctrl+C 退出 |
| 完整本地验收 | `./demo check` |

启动与重置都会用内存 SQLite 重新加载 CSV。验收时，25 名学生、6 个项目、20 条报名恢复为 24、6、18，磁盘数据库及其附属文件的校验值未变。若需保留编辑，使用 Node 24 运行 `npm run dev`。切换模式前须停止原服务。请勿用 `npm run db:init` 重置演示，它会重新部署文件数据库。

首次在其他机器安装时，用 Node 24 在根目录运行 `npm run setup`，再运行 `npm run dev:demo`。安装需要联网，已配置好的电脑无需重装。启动脚本让 npm 离线运行。已验证拦截浏览器外网请求时仪表盘、推荐和报名审批仍可用。[CAP](../srv/server.js) 仅监听本机，未启用真实身份认证。

| 想观察什么 | 打开哪里 |
| --- | --- |
| React 页面和网络请求 | [Dashboard](http://localhost:5173/#dashboard)，浏览器开发者工具的 Network 面板 |
| CAP 提供的服务及预览链接 | [CAP 开发首页](http://localhost:4004/) |
| OData 实体集 | [服务根路径](http://localhost:4004/odata/v4/talent/) |
| 类型、关联、操作和界面注解 | [OData 元数据](http://localhost:4004/odata/v4/talent/$metadata) |

**SAP CAP** 是 SAP Cloud Application Programming Model 的简称。本项目使用其 Node.js 运行时。开发者声明数据模型和服务接口，CAP 负责把 HTTP 请求解析为服务事件、处理通用增删改查、协调事务并调用数据库适配器。报名审批等业务决策由项目代码实现。

可以从下面四个位置跟踪一次批准请求。

1. [Enrollments.tsx](../app/frontend/src/pages/Enrollments.tsx) 的 `EnrollmentActions` 收到点击，调用 `decide('approveEnrollment')`。
2. [api.ts](../app/frontend/src/services/api.ts) 的 `api.decide` 发送 `POST /odata/v4/talent/approveEnrollment`，JSON 请求体携带 `enrollmentID`。
3. [talent-service.cds](../srv/talent-service.cds) 声明操作签名，[talent-service.ts](../srv/talent-service.ts) 的 `transitions` 和 `this.on(action, ...)` 决定是否更新状态。
4. SQLite 写入成功后，[App.tsx](../app/frontend/src/App.tsx) 的 `load` 重新拉取数据。审批状态与占用名额都来自服务器返回的记录。

## 2. 从 CDS 模型看懂三张表

**CDS（Core Data Services）** 用来描述业务数据、关系、约束和服务。项目中的 `.cds` 文件使用 CDS 的定义语言 CDL。先读 [db/schema.cds](../db/schema.cds)，再对照 [srv/talent-service.cds](../srv/talent-service.cds)。

| 概念 | 在项目中如何理解 |
| --- | --- |
| Entity，实体 | `Students`、`Programs` 和 `Enrollments` 分别描述一类业务记录。每条记录由自己的 `ID` 标识。 |
| Aspect，可复用的字段和行为 | `cuid` 提供 UUID 主键，标准创建流程可以生成 ID。学生还使用 `managed`，由 CAP 维护 `createdAt`、`createdBy`、`modifiedAt`、`modifiedBy`。 |
| Association，关联 | `Enrollments.student` 指向一名学生，`Enrollments.program` 指向一个项目。关联允许沿关系查询，相关对象可独立存在。 |
| Composition，组合 | 适用于父对象拥有子对象生命周期的情况，例如订单和订单行，通常支持深层写入与级联删除。本项目保留报名历史，所以没有采用组合。 |
| Projection，投影 | 服务以 `entity Students as projection on talent.Students` 对外提供学生实体。当前投影保留全部字段，日后可以在此缩小公开范围。 |

### 为什么有两个外键和一个独立的报名 ID

`student : Association to Students` 省略了连接条件，属于托管关联。CAP 根据目标实体的主键 `ID` 生成 `student_ID`，同理生成 `program_ID`。这两个字段保存在报名表中。

反方向的 `Students.enrollments` 使用显式条件 `on enrollments.student = $self`，意思是“取指向当前学生的所有报名”。这里的 `$self` 表示当前学生。这个字段用于导航，学生表内不会再保存一份报名 ID 列表。项目侧也有相同的反向关联。

一名学生可以参加多个项目，一个项目也可以有多名学生。两条一对多关系通过报名实体构成多对多关系。报名自身还要记录 `status` 和 `enrolledAt`。审批操作用报名的 `ID` 定位单条申请，组合唯一约束 `@assert.unique.studentProgram: [student, program]` 则防止同一对学生与项目出现两次。

## 3. CDS、CQL、SQL 和 SQLite 各做什么

| 层次 | 当前项目中的例子 | 作用 |
| --- | --- | --- |
| CDS 定义 | [schema.cds](../db/schema.cds) 中的 `entity Enrollments` | 表达业务结构和关联，作为生成数据库结构与服务模型的输入。 |
| CQL 查询 | [talent-service.ts](../srv/talent-service.ts) 的 `approvedSeats` 使用 `cds.ql.SELECT` | 用实体和字段表达查询。适配器把查询转换为具体数据库的 SQL。 |
| SQL | SQLite 中的 `CREATE TABLE`、`UNIQUE`、`SELECT COUNT(*)` | 直接定义或操作关系数据库中的表和数据。 |

[package.json](../package.json) 把 `cds.requires.db.kind` 设为 `sqlite`，文件位置为 `db.sqlite`。官方适配器 `@cap-js/sqlite` 负责连接。配置 `cds.features.assert_integrity = "db"` 让编译结果包含数据库外键。可以用项目自带的命令行工具核对实际输出。

```bash
./node_modules/.bin/cds env requires.db
./node_modules/.bin/cds compile srv --to sql
```

第二条命令只打印建表和建视图语句。输出中的 `talent_Students`、`talent_Programs`、`talent_Enrollments` 是实体对应的表，`TalentService_Students` 等是投影对应的视图。查看 `talent_Enrollments` 可以找到两条外键和 `UNIQUE (student_ID, program_ID)`。单独查看 `status` 列还会发现，合法状态转换需要服务层判断，数据库中的默认值只负责给出初始状态。

实际部署由 `npm run db:init` 执行。CAP 从 [db/data](../db/data/) 读取以命名空间和实体命名的三份 CSV。初始数据为 24 名虚构学生、6 个项目和 18 条报名。可在安装了 SQLite 命令行工具的环境执行只读检查。

```bash
sqlite3 -readonly db.sqlite 'SELECT status, COUNT(*) FROM talent_Enrollments GROUP BY status;'
sqlite3 -readonly db.sqlite 'PRAGMA foreign_key_check;'
```

初始数据中有 7 条已批准、3 条已完成、6 条待审批和 2 条已拒绝的报名。第二条命令没有输出表示没有发现外键违规。

## 4. CAP 怎样从服务声明生成 OData 接口

[srv/talent-service.cds](../srv/talent-service.cds) 使用相对路径 `@path: 'talent'`。CAP 的 OData V4 协议前缀是 `/odata/v4`，组合后得到 `/odata/v4/talent`。服务声明中的实体名成为 URL 中的实体集名称。

OData 是建立在 HTTP 之上的标准化数据访问协议。手写 REST 风格的接口可以自行约定路径、分页参数和 JSON 结构。OData 进一步统一了实体键的表达方式、查询选项、导航属性和 `$metadata` 描述。客户端可以读取元数据了解哪些关系可展开。

以下请求使用 **CAP 通用服务提供器**。以学生为例，路径都相对于服务根路径。

| HTTP 请求 | CAP 事件 | 结果 |
| --- | --- | --- |
| `GET /Students` | `READ` | 读取学生集合，记录在 JSON 的 `value` 数组内 |
| `POST /Students` | `CREATE` | 提交姓名、邮箱等 JSON 字段，成功返回 201 |
| `PATCH /Students(<UUID>)` | `UPDATE` | 只修改提交的字段，例如学位 |
| `DELETE /Students(<UUID>)` | `DELETE` | 删除无报名历史的学生，成功返回 204，响应体为空 |

程序也为 `Programs` 保留通用 CRUD。React 的项目页面聚焦浏览和筛选。报名投影带有 `@readonly`，直接向 `Enrollments` 写入会得到 405。服务还拒绝通过学生或项目的嵌套数据改写报名。即使跳过前端，仍然必须遵守同一套规则。

### 一次查询看懂七个选项

在另一个终端执行下面的只读请求。单引号保护 shell 中的 `$`，URL 中用 `%20` 表示空格、`%27` 表示字符串引号。

```bash
curl -sS 'http://localhost:4004/odata/v4/talent/Enrollments?$filter=status%20eq%20%27PENDING%27&$select=ID,status,enrolledAt&$expand=student($select=firstName,lastName),program($select=title)&$orderby=enrolledAt%20desc,ID&$top=2&$skip=0&$count=true'
```

- `$filter` 只保留 `PENDING`，`$select` 指定所需字段。
- `$expand` 沿 `student` 和 `program` 关联取姓名及项目名，客户端一次 HTTP 请求就能得到关联对象。
- `$orderby` 按报名时间降序排列，时间相同时按 ID 排序。`$skip=0` 从第一条开始，`$top=2` 最多返回两条。
- `$count=true` 返回过滤后、分页前的总数。初始数据的 `@odata.count` 是 6，`value` 中只有两条，第一条是 Nina Monteiro 报名 AI Engineering。

## 5. 自定义处理器如何守住业务规则

[srv/talent-service.ts](../srv/talent-service.ts) 的 `TalentService` 继承 `cds.ApplicationService`。`init()` 注册自定义逻辑，最后调用 `super.init()` 启用标准处理器。

- `this.before(...)` 在通用写入之前检查或规范化输入。学生姓名和邮箱去除首尾空格，邮箱转小写并检查格式与唯一性。`validEmail` 只检查常见地址格式，不验证邮箱所有权。`trimRequired` 在 PATCH 时只检查实际提交的字段。数据库的邮箱唯一约束提供第二层保护。服务还检查传入的 UUID 格式及规范化后的技能列表长度。
- 项目的 `before` 要求容量为正整数，更新时不能低于已批准人数。学生和项目的 `before('DELETE', ...)` 检查是否存在任何状态的报名记录。即使记录已拒绝或已完成，也保留历史并拒绝删除。
- `this.on(...)` 实现自定义操作。处理器使用 `cds.entities('talent')` 获取领域实体，经过检查后写入报名表。只读限制施加在对外的报名投影上。
- `req.reject` 中止请求并返回错误。无效输入通常是 400，记录不存在是 404，不支持的写操作是 405，重复报名、非法转换、满员等冲突是 409。

### Action 和 Function

OData **Action** 可以改变业务状态，本项目用 POST 调用。**Function** 用于无副作用的读取，本项目用 GET 调用 `recommendPrograms(...)`。它们都是在服务根路径下调用的非绑定操作，无需先定位某个实体 URI。

| Action | 输入 | 状态变化 | 关键条件 |
| --- | --- | --- | --- |
| `enrollStudent` | `studentID`、`programID` | 新建 → PENDING | 双方存在，项目开放，组合从未出现过 |
| `approveEnrollment` | `enrollmentID` | PENDING → APPROVED | 再次核对项目开放状态及剩余容量 |
| `rejectEnrollment` | `enrollmentID` | PENDING → REJECTED | 只能拒绝待审批记录 |
| `completeEnrollment` | `enrollmentID` | APPROVED → COMPLETED | 完成后释放名额 |

报名成功与占用名额是不同的时点。项目满员时仍可提交待审批申请。只有 `APPROVED` 占用名额。`REJECTED` 和 `COMPLETED` 是终态，当前策略下相同学生无法再次报名同一项目。若培训分多期，应增加独立的开班实体，再按学生和班次限制重复申请。

### 事务、竞争条件与局限

在批准处理器里，先读取报名和项目，再由 `approvedSeats` 计算已批准人数。下面的查询形态来自同一文件。

```ts
const row = await SELECT.one.from(Enrollments)
  .columns('count(*) as total')
  .where({ program_ID, status: 'APPROVED' });
```

`program_ID` 作为数据传入查询构造器，无需把用户输入拼入 SQL 文本。写回状态时，`.where({ ID, status: from })` 要求数据库中的原状态仍与预期一致。若没有更新到记录，服务会报告冲突。

CAP 将同一请求中的这些数据库操作纳入请求事务。正常完成时提交，处理器抛错或拒绝请求时回滚。提交报名和批准报名是两次独立请求，批准失败时已提交的申请仍是 `PENDING`。

这里需要区分两种竞争。重复报名有数据库组合唯一约束兜底。容量检查则要统计多条记录，单条记录上的状态条件无法独自防止两个申请同时占用最后一个名额。本地 SQLite 适配器的连接池上限为 1，但同一 OData 变更集中的两次审批仍可能同时读到最后一个空位。审批处理器通过 `req.before('commit', ...)` 在提交前复核名额，超额时回滚整个变更集。多实例部署需要结合目标数据库重新设计并验证，例如锁住相应项目行后再计数，或使用带容量条件的原子名额更新。

## 6. React 如何与 CAP 通信

[app/frontend/vite.config.mts](../app/frontend/vite.config.mts) 将 `/odata` 代理到默认地址 `http://127.0.0.1:4004`。浏览器向当前前端站点发出相对路径请求，开发服务器负责转发，减少本地跨域配置。开发环境同时在 [package.json](../package.json) 中关闭了 CAP 的 CORS 中间件。构建后的本地演示由同一个 CAP 进程提供静态文件和 OData 接口。

- [types/index.ts](../app/frontend/src/types/index.ts) 定义 `Student`、`Program`、`Enrollment`、`Recommendation` 等类型。TypeScript 帮助在编译时发现字段或参数使用错误，运行时业务校验仍由服务端执行。
- [services/api.ts](../app/frontend/src/services/api.ts) 的 `request<T>` 处理 JSON、204 空响应和 OData 错误。`collection<T>` 跟随 `@odata.nextLink` 取完各页数据，`api.load` 并行读取三个集合，报名查询使用 `$expand=student,program`。
- [App.tsx](../app/frontend/src/App.tsx) 保存工作区数据、加载状态和错误，提供刷新与重试。没有后端连接时会提示错误。成功写入后重新读取，避免仅凭本地状态猜测提交结果。
- [Students.tsx](../app/frontend/src/pages/Students.tsx) 的 `submit` 调用学生增删改 API。[Programs.tsx](../app/frontend/src/pages/Programs.tsx) 按已批准记录统计空位。[Dashboard.tsx](../app/frontend/src/pages/Dashboard.tsx) 使用同一批数据生成汇总。

这一设计便于演示和调试。随着数据增长，应将搜索、筛选、聚合和分页更多地交给后端，避免每次刷新都下载全部记录。

## 7. Program Assistant 的分数从哪里来

[Assistant.tsx](../app/frontend/src/pages/Assistant.tsx) 允许选择学生，或手动输入逗号分隔的技能。[api.recommend](../app/frontend/src/services/api.ts) 将两种输入编码为 OData 函数参数。字符串内的单引号先写成两个单引号，再做 URL 编码，以保留 `C++`、`R&D` 等字符。

```bash
curl -sS 'http://localhost:4004/odata/v4/talent/recommendPrograms(studentID=10000000-0000-4000-8000-000000000001,skills=null)'
curl -sS "http://localhost:4004/odata/v4/talent/recommendPrograms(studentID=null,skills='Python%2CC%2B%2B')"
```

[srv/talent-service.ts](../srv/talent-service.ts) 的 `recommendPrograms` 拒绝同时提供学生和技能。选择学生时只查询其 `skills` 字段，再读取所有开放项目的 ID、标题和所需技能。[srv/skills.ts](../srv/skills.ts) 包含两个核心函数。

1. `normalizeSkills` 按英文逗号拆分，去掉首尾空格，转小写，丢弃空项并用 `Set` 去重。
2. `recommend` 遍历每个项目的要求，分别得到 `matchedSkills` 与 `missingSkills`。覆盖率为 **四舍五入后的 100 × 匹配项数 ÷ 所需技能数**。同时返回项目 ID、标题和基于实际匹配结果生成的英文解释。按覆盖率降序排列，分数相同按英文标题、项目 ID 排序。

第一条请求选中 Clara Voss。她的技能是 `python, c++, sql`，AI Engineering 要求 `python, machine learning, sql`。匹配两项，还缺 `machine learning`，因此得到 67%。第二条请求仅提供 Python 和 C++，在同一项目上得到 33%。

没有前置要求的项目按 100% 处理。输入为空时，有要求的项目得 0%。技能权重相同，标签需要精确匹配，系统不会自动把 `JS` 当成 `JavaScript`。覆盖率不衡量熟练程度、剩余名额或录取概率。该功能只帮助学生比较培训项目，不对求职者排名，也不自动批准报名。

## 8. 可选的本地模型如何调用工具

网页中的技能比较完全由上一节的确定性算法完成。另有独立终端入口 [tools/ask.ts](../tools/ask.ts)，用于尝试自然语言查询。核心演示无需配置这部分。

在第一个终端运行 `./demo`，第二个终端运行 `./demo ollama`。脚本使用 `~/mini-talent-compass-ollama` 中的 Ollama 和 Qwen3 1.7B，仅监听 `127.0.0.1:11434`，关闭云功能，限制为 2,048 个上下文词元和单路推理。首次启动可能较慢。用 `curl -fsS http://127.0.0.1:11434/api/tags` 确认模型就绪，再在第三个终端运行以下命令。前两问不设置 `STUDENT_ID`。

```sh
./demo ask "Which programs require TypeScript?"
./demo ask "Which programs match C++ and Python skills?"
STUDENT_ID=10000000-0000-4000-8000-000000000001 ./demo ask "What skills are missing for the AI Engineering program?"
```

实测第一问返回 Full-Stack TypeScript。第二问的 AI Engineering、Data Analytics、Systems Programming 覆盖率均为 33%。第三问用 Clara 的档案，AI Engineering 覆盖率为 67%，缺少机器学习。各次查询独立运行。模型可能误解其他问法，CLI 会拒绝结构不合法的调用。关闭 Ollama 后 CLI 会报告连接失败，网页的 Program Assistant 可继续使用。

[tools/assistant.ts](../tools/assistant.ts) 的 `ask` 用 Zod 定义参数及返回结果的结构，并向本地 `127.0.0.1:11434/api/chat` 发送问题和工具描述。模型只能提出一次工具调用。程序验证工具名称和参数后，才会向固定的本地 CAP 地址发出 GET 请求。

| 工具 | 可读取的信息 |
| --- | --- |
| `getStudentProfile` | 只取预选虚构学生的 `skills`。学生 ID 从本机配置读取，模型不能指定其他学生。 |
| `searchPrograms` | 读取开放项目的标题和所需技能，可按标题片段或要求的技能筛选。 |
| `recommendPrograms` | 把技能列表交给同一个 CAP 函数。列表为空时使用预选学生。 |

CLI 只输出经过校验的查询结果，不把模型生成的自由文本当作项目事实。模型不会自动收到学生姓名、邮箱、预选 ID 或 CAP 返回的数据。CLI 会在发送前拒绝含 UUID 的问题。其余问题原文会发给本地模型，请勿输入真实个人信息。该版本没有接入外部付费 API，也没有暴露写入工具。

**验证边界**见 [test/assistant.test.cjs](../test/assistant.test.cjs)。测试模拟 Ollama 的工具选择响应，正常读取路径访问真实的内存 CAP 服务，还验证了未知工具、非法参数和错误返回结构会被拒绝。另用本机隔离目录中的 Ollama 和 Qwen3 1.7B 实测了三条查询，确认模型生成结构化参数，工具返回 CAP 数据。复现命令和限制见 [README](../README.md#optional-local-ollama-cli)。每次 CLI 查询独立运行，第三问以 Clara 的档案为基准，返回所有在开项目，需查看 AI Engineering 这一项。CLI 会提示哪个服务无法连接。已验证浏览器屏蔽外网时，React 仍能通过本机 CAP 推荐项目。

## 9. Fiori Preview 如何复用同一服务

在 [srv/annotations.cds](../srv/annotations.cds) 中，`UI.LineItem` 定义列表列，`UI.SelectionFields` 定义筛选字段，`UI.HeaderInfo` 定义对象标题，`UI.Facets` 和 `UI.FieldGroup` 组织详情。学生详情里的 `enrollments/@UI.LineItem` 沿已有导航属性复用报名列表。

开发模式下可以从 CAP 首页进入 [Students 预览](http://localhost:4004/$fiori-preview/TalentService/Students#preview-app)。React 的列表由 JSX 明确绘制，Fiori elements 可以读取同一服务的元数据和 UI 注解生成页面。可在终端查看这些注解。

```bash
./node_modules/.bin/cds compile srv --to edmx --service TalentService
```

已在 Chrome 验证三个实体的 EDMX 注解、列表、详情、返回导航、学生筛选和关联报名。预览页从 `sapui5.hana.ondemand.com` 加载 UI5 资源，需要联网。沙箱配置的 404 已修复，控制台仍有卸载策略和同步渲染器报错，未阻断上述操作。离线可使用 React 页面与本地 `$metadata`。

## 10. 如何自己验证理解

`./demo check` 依次执行类型检查、ESLint、Prettier、Node 测试、Playwright、构建和构建产物测试。本机使用已安装的 Chrome。自动化测试模拟模型选择，真实模型需单独按第 8 节验证。Fiori 依赖外部 UI5 资源。单机 SQLite 的并发结果不代表多实例部署。开发工具捆绑依赖仍有 3 项高危告警。远端 CI 结果见 [GitHub Actions](https://github.com/CuZn6666/mini-talent-compass/actions/workflows/ci.yml)。

| 练习 | 对照代码与预期 |
| --- | --- |
| 把一个待审批记录直接 PATCH 成已批准 | [test/talent.test.cjs](../test/talent.test.cjs) 的通用写入测试预期 405。改用 Action 才会进入审批检查。 |
| 给一个名额同时提交两次批准 | 同文件的并发测试使用 `Promise.all`，预期一次 200、一次 409，最终一条 APPROVED、一条 PENDING。 |
| 比较 `Python, PYTHON, C++` 与 `python, c++` | 对照 [skills.ts](../srv/skills.ts) 的去重步骤，两次得到相同覆盖率。 |
| 在页面创建、编辑、删除一名临时学生 | 参照 [test/ui.spec.ts](../test/ui.spec.ts)，观察 Network 面板中的 POST、PATCH、DELETE，以及每次写入后的重新读取。 |

`npm test` 运行 Node 测试和 CAP 集成测试。[test/talent.test.cjs](../test/talent.test.cjs) 通过 `cds.test('serve', 'all', '--in-memory')` 在随机端口启动真实服务，每次重置数据前确认数据库是 `:memory:`，保护开发用的 `db.sqlite`。

按 [README](../README.md) 准备浏览器后使用 `npm run test:ui`。[playwright.config.ts](../playwright.config.ts) 为测试另起内存 CAP 服务和 Vite 服务，分别使用 4010 和 5175 端口。`npm run typecheck` 检查 TypeScript，`npm run build` 构建后端和前端。

构建时，[tools/prepare-build.mjs](../tools/prepare-build.mjs) 检查编译出的 JavaScript，移除构建目录中重复的 TypeScript 副本，并复制演示 CSV。前端构建结果最终进入 `gen/srv/app`。运行 `npm run test:built` 可执行[构建产物冒烟测试](../tools/smoke-build.mjs)，检查首页、学生数量和一次真实的技能匹配调用。需要手动体验时，停止开发服务后运行 `npm run start:built`，访问 [4004 端口](http://localhost:4004/)。这种模式同样使用临时内存数据库。

进一步阅读可从 SAP 官方的 [CDS 定义语言](https://cap.cloud.sap/docs/cds/cdl)、[数据库结构生成](https://cap.cloud.sap/docs/guides/databases/cdl-to-ddl)、[服务定义](https://cap.cloud.sap/docs/guides/services/providing-services)、[请求事务](https://cap.cloud.sap/docs/node.js/cds-tx) 和 [Fiori 集成](https://cap.cloud.sap/docs/guides/uis/fiori) 开始。
