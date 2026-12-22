import '@servicenow/sdk/global'
import { RestApi } from '@servicenow/sdk/core'
import { proxyDelete, proxyGet, proxyPatch, proxyPost, proxyPut } from '../../server/palomar-proxy'
import { palomarProxyAcl } from '../security/roles.now'

// Same-origin gateway from the dashboard to the Python backend on AWS.
// URL: /api/x_2352902_palmon/palomar_proxy/request?path=/api/...
// Keep in sync with PROXY_BASE_URL in src/client/config.ts.

RestApi({
    $id: Now.ID['rest-palomar-proxy'],
    name: 'Palomar Monitor Proxy',
    serviceId: 'palomar_proxy',
    shortDescription: 'Forwards Palomar Monitor dashboard calls to the Python backend.',
    consumes: 'application/json',
    produces: 'application/json',
    enforceAcl: [palomarProxyAcl],
    routes: [
        {
            $id: Now.ID['route-proxy-get'],
            name: 'proxy_get',
            method: 'GET',
            path: '/request',
            script: proxyGet,
            parameters: [
                {
                    $id: Now.ID['param-proxy-get-path'],
                    name: 'path',
                    required: true,
                    shortDescription: 'Backend path including its query string, URL encoded. Must start with /api/.',
                    exampleValue: '/api/tables/keywords?status=active',
                },
            ],
        },
        {
            $id: Now.ID['route-proxy-post'],
            name: 'proxy_post',
            method: 'POST',
            path: '/request',
            script: proxyPost,
            parameters: [
                {
                    $id: Now.ID['param-proxy-post-path'],
                    name: 'path',
                    required: true,
                    shortDescription: 'Backend path including its query string, URL encoded. Must start with /api/.',
                    exampleValue: '/api/tables/keywords?status=active',
                },
            ],
        },
        {
            $id: Now.ID['route-proxy-put'],
            name: 'proxy_put',
            method: 'PUT',
            path: '/request',
            script: proxyPut,
            parameters: [
                {
                    $id: Now.ID['param-proxy-put-path'],
                    name: 'path',
                    required: true,
                    shortDescription: 'Backend path including its query string, URL encoded. Must start with /api/.',
                    exampleValue: '/api/tables/keywords?status=active',
                },
            ],
        },
        {
            $id: Now.ID['route-proxy-patch'],
            name: 'proxy_patch',
            method: 'PATCH',
            path: '/request',
            script: proxyPatch,
            parameters: [
                {
                    $id: Now.ID['param-proxy-patch-path'],
                    name: 'path',
                    required: true,
                    shortDescription: 'Backend path including its query string, URL encoded. Must start with /api/.',
                    exampleValue: '/api/tables/keywords?status=active',
                },
            ],
        },
        {
            $id: Now.ID['route-proxy-delete'],
            name: 'proxy_delete',
            method: 'DELETE',
            path: '/request',
            script: proxyDelete,
            parameters: [
                {
                    $id: Now.ID['param-proxy-delete-path'],
                    name: 'path',
                    required: true,
                    shortDescription: 'Backend path including its query string, URL encoded. Must start with /api/.',
                    exampleValue: '/api/tables/keywords?status=active',
                },
            ],
        },
    ],
})
