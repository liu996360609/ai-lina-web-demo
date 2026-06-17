#!/usr/bin/env python3
"""读取 Excel 业务链接配置"""
from openpyxl import load_workbook

wb = load_workbook("AI李娜业务办理链接及特定标识.xlsx")
ws = wb.active
# Print all rows including header
for i, row in enumerate(ws.iter_rows(values_only=True)):
    print(f"Row {i+1}: {row}")
