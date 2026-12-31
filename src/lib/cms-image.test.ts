import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { imageAlignStyle } from './cms-image'

describe('imageAlignStyle', () => {
  it('floats left so text can wrap on the right', () => {
    const style = imageAlignStyle('left', 240)
    assert.match(style, /float: left/)
    assert.match(style, /width: 240px/)
  })

  it('floats right so text can wrap on the left', () => {
    const style = imageAlignStyle('right', '320')
    assert.match(style, /float: right/)
    assert.match(style, /width: 320px/)
  })

  it('centers the image without floating', () => {
    const style = imageAlignStyle('center', 400)
    assert.match(style, /float: none/)
    assert.match(style, /margin-left: auto/)
    assert.doesNotMatch(style, /float: left/)
  })
})
