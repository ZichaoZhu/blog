---
title: "MCP"
slug: "mcp"
id: "mcp"
date: "2026-12-13"
description: "从一次借书查询出发，读懂 MCP 的三个核心组件，追踪一次工具调用中请求和结果的传递过程。"
type: log
research:
  kind: guide
topics: [machine-learning]
tags: [MCP, 大语言模型, 工具调用]
visibility: published
author: Goongmly
---

早上 9 点，你在松果图书馆的网站上看到，东馆还剩一本《西游记》。下午 3 点，你把早上的截图发给 AI 助手。

> **图上**还剩几本？
>
> **现在**还剩几本？

第一问看图就能答。第二问得重新查，因为中午有人借走了最后一本。

![东馆早上 9 点有一本《西游记》可借，下午 3 点这本书已借出。](./mcp-assets/bookshelf.png)

你真正想问的是「我晚上 7 点才能到，去东馆还是西馆借《西游记》？」

要给出有依据的建议，助手得查两家分馆的可借数量，再读今天的开放时间。**怎么让 AI 应用调用图书馆已有的查询程序，把结果交给模型？** 我们用 MCP 来解决这个问题。

## MCP 是什么？

**MCP** 的全名是 **Model Context Protocol（模型上下文协议）**，由 Anthropic 于 [2024 年 11 月 25 日发布](https://www.anthropic.com/news/model-context-protocol)。它是一套开放的通信协议，目的是**让不同的 AI 应用按统一规则接入外部工具和数据源**。这套规则涵盖了发现可用功能、发起调用和接收结果的过程。

**上下文**是模型生成当前回答时能参考的信息，包括用户问题、对话记录和应用提供的资料。应用通过 MCP 取得外部数据后，可以把相关内容加入上下文。这样，模型无需重新训练就能在本次回答中使用这些数据。

## 为什么需要统一的通信协议？

应用能直接调用外部系统的接口，但各个系统的操作名称、参数格式和返回值各不相同。如果每款应用都单独适配每个系统，同一个查询功能就要对接很多遍。

MCP 把接入工作分成两部分。

- **应用开发者**实现一套通用逻辑，读取功能说明、提交参数、接收结果。
- **服务开发者**按协议描述自己提供的功能，把收到的请求转换成底层系统能执行的操作。

同一个服务可以供多个兼容的应用使用。即使底层接口发生变化，只要对外提供的功能和调用方式保持不变，开发者就只需修改服务端。

## Host、Client 和 Server 各负责什么？

[MCP 的架构](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture)中有三个核心角色。**一个 Host 可以管理多个 Client，每个 Client 对接一个 Server。**

![语言模型与 Host 交互。Host 内的两个 Client 分别通过 MCP 对接本地 Server 和远程 Server。](./mcp-assets/mcp-architecture.png)

1. **Host（宿主应用）**接收用户提问，与模型交互，管理可用的服务和用户授权，最后把回答呈现给用户。Claude Desktop 就是一个 Host。
2. **Client（客户端）**是 Host 内部负责通信的组件。它向对应的 Server 获取能力说明，按协议发送请求，再把响应交回 Host。
3. **Server（服务端）**把外部系统的功能或数据开放给 Client。它负责校验请求、访问底层系统并返回结果，可以运行在本机或远端。

**MCP 规定的是 Client 与 Server 之间的通信。** Host 如何与模型交互，由应用开发者决定。

## 一次工具调用是怎样完成的？

[MCP 规范](https://modelcontextprotocol.io/specification/2026-07-28)把通信分成两层。

- **数据层**规定消息怎么写。MCP 采用 [JSON-RPC 2.0](https://modelcontextprotocol.io/specification/2026-07-28/basic) 格式。客户端在请求里写明方法名、所需参数和请求编号。服务端在响应里带回同一个编号，让客户端能把结果和请求配对。
- **传输层**负责把消息送达。本机的两个进程常用标准输入输出（stdio）传递消息，远程服务常用 [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)。

Server 可以将一项功能开放给应用调用，这项功能就称为**工具**。下图展示一次由模型选择工具的典型流程。

![工具调用时序图。Client 获取工具清单，模型根据问题建议工具和参数，Host 核对权限后由 Client 发起调用，Server 返回结果，模型据此回答。](./mcp-assets/tool-call-flow.png)

1. **发现工具。** Client 用 `tools/list` 取得工具清单。模型根据工具说明判断何时使用它，程序则根据输入规范（`inputSchema`）检查参数类型和必填项。
2. **选择工具。** Host 把用户问题和可用工具的说明交给模型。模型根据用户意图选出工具并给出参数。若缺少必要信息，助手可以先追问。
3. **执行工具。** Host 核对参数和用户授权后，Client 通过 `tools/call` 提交工具名和参数。Server 执行操作，返回结果或报告错误。
4. **生成回答。** Host 把返回内容加入上下文，再次请求模型生成回答，并把回答展示给用户。

在这条流程中，模型参与了两次。第一次提出**需要查什么**，第二次根据**实际查到了什么**作答。

## 工具、资源和提示模板有什么区别？

Server 可以按需提供以下三类能力。

| 能力 | 请求内容 | 返回内容 |
| :--- | :--- | :--- |
| [工具 Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) | 工具名、参数 | 执行结果 |
| [资源 Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources) | 资源标识符（URI） | 资源内容 |
| [提示模板 Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts) | 模板名、参数 | 提示消息 |

工具和资源都能提供数据。区别在于，`tools/call` 请求服务端**执行一项操作**，`resources/read` 请求服务端**读取指定内容**。`prompts/get` 则用参数填充模板，得到一组可以交给模型的消息。取回模板本身不会执行其中的指令。

## 回到图书馆，晚上 7 点该去哪家？

> 我晚上 7 点才能到，去东馆还是西馆借《西游记》？

松果图书馆的 Server 提供了一个查询工具 `check_book`。它的说明里列出了两个必填参数，书名 `title` 和分馆 `branch`。一次只能查一家馆，因此 Client 要调用两次工具。

**第一步，查余量。** 这是本地演示中查询西馆时收发的消息，只保留关键字段。

~~~text source="/mcp-demo/library.py:23-36"
请求  id = 4
方法  tools/call
工具  check_book
参数  title = 西游记
      branch = 西馆

响应  id = 4
结果  available = 1
~~~

请求和响应的编号都是 `4`，因此 Client 能把返回的 `available = 1` 对应到西馆这次查询。东馆的查询返回 0 本。

**第二步，读时间表。** Client 用 `resources/read` 读取馆方的开放时间表 `library://songguo/hours`。Host 把时间表和两次查询结果交给模型，模型再结合你提供的到达时间作判断。

![下午 3 点东馆可借 0 本，18 点关门。西馆可借 1 本，20 点关门。](./mcp-assets/which-branch.png)

**怎么判断「0 本」是真的借完了？** 我在本地做了两次对照。固定书名和分馆，只把东馆最后一本书改为已借出，查询成功，`available` 从 1 变成了 0。再模拟馆藏系统故障，工具返回 `isError = true`。此时可借数量**未知**，不能当成 0 本。

*松果图书馆和馆藏数据均为虚构。[查询记录](/mcp-demo/query-log.txt)来自本地 MCP 客户端和服务端。[演示程序](/mcp-demo/library.py)使用预设参数，没有调用语言模型。安装 [uv](https://docs.astral.sh/uv/guides/scripts/) 后可运行 `uv run library.py` 复现。*

把下午 3 点查到的结果和你的到达时间放在一起，就能回答开头的问题了。

> 建议去西馆。东馆晚上 6 点就关门了。西馆晚上 8 点关门，你 7 点到还来得及。下午 3 点查询时西馆还有 1 本，尚未为你预留，出发前最好再查一次。

到了晚上 7 点，下午的查询结果也和早上那张截图一样，只能说明**当时**还剩几本。想知道**现在**还剩几本，就得再查一次。

![MCP 六问目标树，梳理协议的用途、三个核心角色、工具调用流程、三类能力和查书结果的验证。](./mcp-assets/six-question-tree.png)
