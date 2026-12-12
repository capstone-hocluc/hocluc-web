import { useState } from 'react'
import { getErrorMessage } from '../../../../lib/errors'
import { showErrorToast, showSuccessToast } from '../../../../lib/toastBus'
import { addCartItem } from '../../../../services/cartService'

/** Adds one course through the normal cart, then opens the cart; checkout stays the student's own step. */
export function useAddToCart(onNavigate: (path: string) => void) {
  const [adding, setAdding] = useState<string | null>(null)
  const add = async (courseId: string) => {
    if (adding) return
    setAdding(courseId)
    try {
      await addCartItem(courseId)
      showSuccessToast('Đã thêm khóa học vào giỏ hàng.')
      onNavigate('/cart')
    } catch (error) {
      showErrorToast(getErrorMessage(error))
    } finally {
      setAdding(null)
    }
  }
  return { adding, add }
}
