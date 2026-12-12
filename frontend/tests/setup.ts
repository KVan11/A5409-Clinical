import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
})

// Test trang mặc định có đủ quyền
vi.mock('../src/components/medicine/shared/usePermissions', () => ({ default: () => () => true }))
