# /// script
# requires-python = ">=3.10"
# dependencies = ["mcp==2.3.0"]
# ///
"""在本机运行 uv run library.py。两家分馆和馆藏均为虚构，无需模型密钥。"""
import argparse
import asyncio
import sys
from pathlib import Path

from mcp import Client, StdioServerParameters
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import BaseModel


class Stock(BaseModel):
    title: str
    branch: str
    available: int


def library(scene: str) -> MCPServer:
    app = MCPServer("松果图书馆", version="1.0")
    # 两个时刻只改东馆的可借数。故障场景保留下午的记录，但模拟馆藏系统无法读取。
    records = {("西游记", "东馆"): 1 if scene == "morning" else 0,
               ("西游记", "西馆"): 1}

    @app.tool()
    def check_book(title: str, branch: str) -> Stock:
        """查询某本书在指定分馆的可借数量。请提供书名（不带书名号）和分馆（东馆或西馆）。"""
        if scene == "unavailable":
            raise ToolError("馆藏系统暂时无法读取")
        if (title, branch) not in records:
            raise ToolError("没有这条记录，请核对书名和分馆")
        return Stock(title=title, branch=branch, available=records[title, branch])

    @app.resource("library://songguo/hours", mime_type="text/plain")
    def hours() -> str:
        """两馆今天的开放时间。"""
        return "东馆 09:00–18:00，西馆 09:00–20:00。"

    @app.prompt()
    def plan_visit(title: str) -> str:
        """生成一段出门借书前可以问的话。"""
        return f"请查查《{title}》在东馆和西馆各有几本可借，再告诉我两馆今天几点关门。"

    return app


async def demonstrate() -> None:
    print("松果图书馆  |  虚构馆藏，本地演示")
    for scene, label in [("morning", "上午 9 点"), ("afternoon", "下午 3 点"),
                         ("unavailable", "模拟故障")]:
        params = StdioServerParameters(
            command=sys.executable,
            args=[str(Path(__file__).resolve()), "--serve", scene],
        )
        async with Client(params) as client:
            if scene == "morning":
                (tool,) = (await client.list_tools()).tools
                print("工具说明  ", tool.description)
            branches = ["东馆", "西馆"] if scene == "afternoon" else ["东馆"]
            for branch in branches:
                result = await client.call_tool("check_book", {"title": "西游记", "branch": branch})
                if result.is_error:
                    if scene != "unavailable" or "馆藏系统暂时无法读取" not in result.content[0].text:
                        raise RuntimeError(result.content[0].text)
                    print(f"{label}  |  {branch}《西游记》  |  查询失败，可借数量未知")
                else:
                    book = Stock.model_validate(result.structured_content)
                    print(f"{label}  |  {book.branch}《{book.title}》  |  可借 {book.available} 本")
            if scene == "afternoon":
                hours = await client.read_resource("library://songguo/hours")
                question = await client.get_prompt("plan_visit", arguments={"title": "西游记"})
                print("开放时间  | ", hours.contents[0].text)
                print("提示模板  | ", question.messages[0].content.text)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--serve", choices=["morning", "afternoon", "unavailable"])
    args = parser.parse_args()
    if args.serve:
        library(args.serve).run(transport="stdio")
    else:
        asyncio.run(demonstrate())
