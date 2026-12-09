import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PageList from '../PageList.vue'

describe('PageList', () => {
  it('counts each page’s icons, and the suggestions waiting there apart', () => {
    const wrapper = mount(PageList, {
      props: {
        pdf: null,
        pageCount: 3,
        page: 1,
        iconCounts: [2, 0, 0],
        suggestedCounts: [0, 0, 1],
      },
    })
    const rows = wrapper
      .findAll('.page-row')
      .map((row) => row.findAll('strong, small').map((part) => part.text()))
    expect(rows).toEqual([
      ['Page 1', '2 icons'],
      ['Page 2', 'No icons yet'],
      ['Page 3', 'No icons yet', '1 suggestion'],
    ])
  })
})
