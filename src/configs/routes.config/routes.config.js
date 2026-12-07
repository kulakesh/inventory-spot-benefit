import authRoute from './authRoute'
import adminRoute from './adminRoute'
import userRoute from './userRoute'
import otherRoute from './otherRoute'
import franchiseeRoute from './franchiseeRoute'
import posRoute from './posRoute'
import { lazy } from 'react'

export const publicRoutes = [
    ...authRoute,
    {
        key: 'pos-test',
        path: `/pos-test`,
        component: lazy(() => import('@/views/pos/Pos')),
        authority: [],
        meta: {
            layout: 'blank',
            footer: false,
            pageContainerType: 'gutterless',
            pageBackgroundType: 'plain',
        },
    },
]

export const protectedRoutes = [
    ...adminRoute,
    ...userRoute,
    ...franchiseeRoute,
    ...posRoute,
    ...otherRoute,
    
]
