import { lazy } from 'react'
import { POS } from '@/constants/roles.constant'

const franchiseeRoute = [
    {
        key: `${POS}:dashboard`,
        path: `${POS}/dashboard`,
        component: lazy(() => import('@/views/pos/Pos')),
        authority: [],
        meta: {
            layout: 'blank',
            footer: false,
            pageContainerType: 'gutterless',
            pageBackgroundType: 'plain',
        },
    },
    {
        key: `${POS}:receipt`,
        path: `${POS}/receipt`,
        component: lazy(() => import('@/views/pos/Receipt')),
        authority: [POS],
        meta: {
            layout: 'blank',
            footer: false,
            pageContainerType: 'gutterless',
            pageBackgroundType: 'plain',
        },
    },
    
]

export default franchiseeRoute
