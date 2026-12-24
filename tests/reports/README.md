# Báo cáo kiểm thử — BlueMoon

| Mục | Báo cáo               | File                       | Trạng thái                                |
| --- | --------------------- | -------------------------- | ----------------------------------------- |
| 9.1 | Test Execution Report | `TEST_EXECUTION_REPORT.md` | Có. Kết quả thủ công cập nhật sau vòng 1  |
| 9.2 | Bug Report            | `BUG_REPORT.md`            | Có. 8 lỗi (#55, #80 → #86) đã sửa và đóng |
| 9.3 | Evidence              | `EVIDENCE.md`, `evidence/` | Có log, ảnh E2E, file xuất                |
| 9.4 | Regression Checklist  | `REGRESSION_CHECKLIST.md`  | Làm sau code freeze 24:00 ngày 24/12/2026 |

**Tóm tắt ngày 24/12/2026:** 1.041 ca tự động đạt (Unit BE 320, Vitest FE 289, Integration Test 427, E2E 5). Coverage backend 86,9%, frontend 77,9%. 8 lỗi backend phát hiện qua kiểm thử đều đã sửa và đóng issue.

```
tests/reports/
├── README.md
├── TEST_EXECUTION_REPORT.md
├── BUG_REPORT.md
├── EVIDENCE.md
└── evidence/
    ├── test-logs/log và coverage của Unit BE, Vitest FE, Integration Test, E2E
    ├── e2e/      ảnh từng bước và file xuất của 4 luồng E2E
    ├── ci/       ảnh CI xanh trên GitHub Actions
    └── manual/   ảnh và kết quả test case thủ công
```
