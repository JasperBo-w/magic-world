# 快照信息

| 项 | 值 |
| --- | --- |
| 快照日期 | 2026-12-07 |
| 工作目录 | `D:\SmallMagic-Handoff-20261207` |
| 构建号 | `C5KyJOD8` |
| 清单文件 | `AI_HANDOFF/FILE_MANIFEST.csv` |
| 清单文件数 | 2010 |
| 清单覆盖字节 | 117,035,420 |
| 清单 SHA-256 | `4F8AAC0798BB20A3497F1F402B7D49C1EE6446D6EF6AECA32F66F9E404932CAF` |

`FILE_MANIFEST.csv` 覆盖除自身、`SNAPSHOT_INFO.md` 和运行中日志外的目录文件。日志目录 `AI_HANDOFF/logs/` 会在本地预览运行时持续变化，因此不纳入固定校验清单。

校验目录文件：

```powershell
Import-Csv AI_HANDOFF\FILE_MANIFEST.csv | ForEach-Object {
  $actual = (Get-FileHash -LiteralPath $_.RelativePath -Algorithm SHA256).Hash
  if ($actual -ne $_.SHA256) { Write-Output "MISMATCH $($_.RelativePath)" }
}
```

