import { mergeAttributes, ResizableNodeView } from '@tiptap/core'
import Image from '@tiptap/extension-image'

export type ImageAlign = 'left' | 'center' | 'right'

export function imageAlignStyle(
  align: ImageAlign,
  width?: number | string | null,
  _height?: number | string | null
) {
  const size = [
    width ? `width: ${typeof width === 'number' || /^\d+$/.test(String(width)) ? `${width}px` : width}` : null,
    'max-width: 100%',
    'height: auto',
  ]
    .filter(Boolean)
    .join('; ')

  if (align === 'left') {
    return `${size}; float: left; margin: 0.35rem 1rem 0.5rem 0;`
  }

  if (align === 'right') {
    return `${size}; float: right; margin: 0.35rem 0 0.5rem 1rem;`
  }

  return `${size}; display: block; float: none; margin-left: auto; margin-right: auto;`
}

function parseAlign(element: HTMLElement): ImageAlign {
  const dataAlign = element.getAttribute('data-align')
  if (dataAlign === 'left' || dataAlign === 'right' || dataAlign === 'center') {
    return dataAlign
  }

  const float = element.style.float
  if (float === 'left' || float === 'right') return float
  return 'center'
}

function applyContainerAlign(container: HTMLElement, align: ImageAlign) {
  container.setAttribute('data-align', align)
}

export const CmsImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: 'center',
        parseHTML: (element) => parseAlign(element),
        renderHTML: (attributes) => ({
          'data-align': attributes.align || 'center',
        }),
      },
    }
  },

  renderHTML({ HTMLAttributes }) {
    const align = (HTMLAttributes['data-align'] || 'center') as ImageAlign
    return [
      'img',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        style: imageAlignStyle(align, HTMLAttributes.width, HTMLAttributes.height),
      }),
    ]
  },

  addNodeView() {
    if (!this.options.resize || !this.options.resize.enabled || typeof document === 'undefined') {
      return null
    }

    const { directions, minWidth, minHeight, alwaysPreserveAspectRatio } = this.options.resize

    return ({ node, getPos, HTMLAttributes, editor }) => {
      const el = document.createElement('img')
      el.draggable = false

      const mergedAttributes = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)

      Object.entries(mergedAttributes).forEach(([key, value]) => {
        if (value != null) {
          switch (key) {
            case 'width':
            case 'height':
              break
            default:
              el.setAttribute(key, value)
              break
          }
        }
      })

      if (mergedAttributes.src !== null) {
        el.src = mergedAttributes.src
      }

      const nodeView = new ResizableNodeView({
        element: el,
        editor,
        node,
        getPos,
        onResize: (width, height) => {
          el.style.width = `${width}px`
          el.style.height = `${height}px`
        },
        onCommit: (width, height) => {
          const pos = getPos()
          if (pos === undefined) {
            return
          }

          this.editor
            .chain()
            .setNodeSelection(pos)
            .updateAttributes(this.name, {
              width,
              height,
            })
            .run()
        },
        onUpdate: (updatedNode) => {
          if (updatedNode.type !== node.type) {
            return false
          }

          if (updatedNode.attrs.src) {
            el.src = updatedNode.attrs.src
          }
          if (updatedNode.attrs.alt) {
            el.alt = updatedNode.attrs.alt
          }
          el.setAttribute('data-align', updatedNode.attrs.align || 'center')
          el.style.width = updatedNode.attrs.width ? `${updatedNode.attrs.width}px` : ''
          el.style.height = updatedNode.attrs.height ? `${updatedNode.attrs.height}px` : 'auto'
          applyContainerAlign(nodeView.dom as HTMLElement, updatedNode.attrs.align || 'center')
          return true
        },
        options: {
          directions,
          min: {
            width: minWidth,
            height: minHeight,
          },
          preserveAspectRatio: alwaysPreserveAspectRatio === true,
        },
      })

      const dom = nodeView.dom as HTMLElement
      applyContainerAlign(dom, node.attrs.align || 'center')

      dom.style.visibility = 'hidden'
      dom.style.pointerEvents = 'none'
      el.onload = () => {
        dom.style.visibility = ''
        dom.style.pointerEvents = ''
      }

      return nodeView
    }
  },
})
