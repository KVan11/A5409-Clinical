"""Điền file mẫu đơn thuốc CLI-18, thay cho ModifyExcel.exe của Access.

Dữ liệu vào (stdin) giống params.json của Access:
    {"sheets": [{"name": "18.SOC", "visible": true, "cells": [{"pos": "A7", "value": "..."}]}]}
Chỉ sửa XML của ô cần điền và trạng thái ẩn/hiện sheet; phần còn lại của mẫu giữ nguyên.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import zipfile

from visit_schedule import NS, clear_cell, find_cell, parse_xml, tag, to_xml, write_text

WORKBOOK_PATH = "xl/workbook.xml"
WORKBOOK_RELS_PATH = "xl/_rels/workbook.xml.rels"
REL_ID = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


def sheet_paths(files: dict[str, bytes]) -> dict[str, str]:
    """Tên sheet → đường dẫn file XML của sheet."""
    workbook = parse_xml(files[WORKBOOK_PATH])
    rels = parse_xml(files[WORKBOOK_RELS_PATH])
    targets = {rel.get("Id"): rel.get("Target") for rel in rels.findall("rel:Relationship", NS)}
    paths = {}
    for sheet in workbook.find("x:sheets", NS):
        target = targets[sheet.get(REL_ID)].lstrip("/")
        paths[sheet.get("name")] = target if target.startswith("xl/") else "xl/" + target
    return paths


def write_value(cell, value: str | int | float) -> None:
    clear_cell(cell)
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        etree_value = cell.makeelement(tag("v"), {})
        etree_value.text = repr(value) if isinstance(value, float) else str(value)
        cell.append(etree_value)
    else:
        write_text(cell, str(value))


def fill(template_path: str, output_path: str, sheets: list[dict]) -> None:
    with zipfile.ZipFile(template_path) as template:
        entries = template.infolist()
        files = {entry.filename: template.read(entry.filename) for entry in entries}

    paths = sheet_paths(files)
    workbook = parse_xml(files[WORKBOOK_PATH])
    order = [sheet.get("name") for sheet in workbook.find("x:sheets", NS)]
    visible = {item["name"]: bool(item["visible"]) for item in sheets}
    if not any(visible.get(name, True) for name in order):
        raise ValueError("Không có sheet nào được hiện")

    # 1. Điền ô của từng sheet
    for item in sheets:
        if item["name"] not in paths:
            raise ValueError(f"Mẫu không có sheet {item['name']}")
        path = paths[item["name"]]
        sheet = parse_xml(files[path])
        for cell in item["cells"]:
            write_value(find_cell(sheet, cell["pos"]), cell["value"])
        files[path] = to_xml(sheet)

    # 2. Ẩn sheet; sheet đang chọn phải là sheet hiện đầu tiên (Excel báo lỗi nếu chọn sheet ẩn)
    first_visible = next(index for index, name in enumerate(order) if visible.get(name, True))
    for index, sheet_element in enumerate(workbook.find("x:sheets", NS)):
        name = sheet_element.get("name")
        if visible.get(name, True):
            sheet_element.attrib.pop("state", None)
        else:
            sheet_element.set("state", "hidden")
        sheet = parse_xml(files[paths[name]])
        for view in sheet.iter(tag("sheetView")):
            if index == first_visible:
                view.set("tabSelected", "1")
            else:
                view.attrib.pop("tabSelected", None)
        files[paths[name]] = to_xml(sheet)
    workbook.find("x:bookViews/x:workbookView", NS).set("activeTab", str(first_visible))
    files[WORKBOOK_PATH] = to_xml(workbook)

    try:
        with zipfile.ZipFile(output_path, "w") as output:
            for entry in entries:
                output.writestr(entry, files[entry.filename])
    except Exception:
        # Không để lại file dở dang
        if os.path.exists(output_path):
            os.remove(output_path)
        raise


def main(argv: list[str] | None = None) -> int:
    # In được tiếng Việt trên Windows
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="Điền file mẫu đơn thuốc CLI-18.")
    parser.add_argument("--template", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args(argv)

    try:
        data = json.loads(sys.stdin.buffer.read().decode("utf-8"))
        if not isinstance(data, dict) or not isinstance(data.get("sheets"), list):
            raise ValueError("Dữ liệu vào phải có mảng sheets")
        fill(args.template, args.output, data["sheets"])
        print(f"Đã điền {len(data['sheets'])} sheet đơn thuốc")
    except Exception as error:
        print(f"Lỗi: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
