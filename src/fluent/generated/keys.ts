import '@servicenow/sdk/global'

declare global {
    namespace Now {
        namespace Internal {
            interface Keys extends KeysRegistry {
                explicit: {
                    'acl-palomar-proxy': {
                        table: 'sys_security_acl'
                        id: '793cdc00ea2047249bbd51266dab3715'
                    }
                    'app.css': {
                        table: 'sys_ux_theme_asset'
                        id: '9cc271a6703d4eeea6e1b224c174e721'
                    }
                    bom_json: {
                        table: 'sys_module'
                        id: '10d405c449e94197bad083b855ca4c2a'
                    }
                    'components/CitationsView.css': {
                        table: 'sys_ux_theme_asset'
                        id: '8c22d655321a4ab88a9effe84ef71e71'
                    }
                    'components/KeywordsView.css': {
                        table: 'sys_ux_theme_asset'
                        id: '33553e38f68741a1bbb270dfbc8e4053'
                    }
                    'menu-palomar-monitor': {
                        table: 'sys_app_application'
                        id: '2d417f4320124405807c3822a21ddc98'
                    }
                    'module-palomar-backend-settings': {
                        table: 'sys_app_module'
                        id: '274b36beaf314b0589a07a55712bc19e'
                    }
                    'module-palomar-dashboard': {
                        table: 'sys_app_module'
                        id: 'ab892a89ac7e42de98f45b48d434fb3d'
                    }
                    package_json: {
                        table: 'sys_module'
                        id: '89ed0ca448e245fbbd2809a2bc866c9c'
                    }
                    'param-proxy-delete-path': {
                        table: 'sys_ws_query_parameter'
                        id: 'ae2f9e220b0d4ce99598e4e431eeef5b'
                    }
                    'param-proxy-get-path': {
                        table: 'sys_ws_query_parameter'
                        id: '523f93c1740b489bba39aa05f0cb322d'
                    }
                    'param-proxy-patch-path': {
                        table: 'sys_ws_query_parameter'
                        id: '304e1945d32249929e5a97f67f67d8d8'
                    }
                    'param-proxy-post-path': {
                        table: 'sys_ws_query_parameter'
                        id: '1158cbc76d994009b4d42e8a8eb79869'
                    }
                    'param-proxy-put-path': {
                        table: 'sys_ws_query_parameter'
                        id: '81c786c6745e4186936b1a3cfcc60369'
                    }
                    'prop-backend-api-key': {
                        table: 'sys_properties'
                        id: 'cb06cb101ab84abeb6270f9f9abed3c7'
                    }
                    'prop-backend-api-key-header': {
                        table: 'sys_properties'
                        id: '9f72e35410b14af88e68199ecabeb718'
                    }
                    'prop-backend-base-url': {
                        table: 'sys_properties'
                        id: 'faf91f40a88949b99308e895c5997891'
                    }
                    'prop-backend-timeout-ms': {
                        table: 'sys_properties'
                        id: '84695d7621504ea39c3438417a0d4224'
                    }
                    'rest-palomar-proxy': {
                        table: 'sys_ws_definition'
                        id: '965c5684c1d644b08e5f56fbd5a7e7d6'
                    }
                    'route-proxy-delete': {
                        table: 'sys_ws_operation'
                        id: '29e1f405453347719f87cbe4ef481823'
                    }
                    'route-proxy-get': {
                        table: 'sys_ws_operation'
                        id: '48e1a0b59e8f40d092c23090dea5ec4b'
                    }
                    'route-proxy-patch': {
                        table: 'sys_ws_operation'
                        id: '18df1f2fe7c9413385c554dd7e967777'
                    }
                    'route-proxy-post': {
                        table: 'sys_ws_operation'
                        id: 'ca7a722ecc944ac6bd76161fa5d08a2e'
                    }
                    'route-proxy-put': {
                        table: 'sys_ws_operation'
                        id: '5fc95cf536bc43bcb4c48814eeaa00f2'
                    }
                    'route-public-dashboard': {
                        table: 'sys_ws_operation'
                        id: 'a0fe714b92ea42f1914a310f6a7f5692'
                    }
                    'src_server_palomar-proxy_ts': {
                        table: 'sys_module'
                        id: '282762a9faee45bf9c66a84e8916aa0f'
                    }
                }
                composite: [
                    {
                        table: 'sys_ws_query_parameter_map'
                        id: '001987f824e547af95975d48637c21d3'
                        key: {
                            web_service_operation: '29e1f405453347719f87cbe4ef481823'
                            web_service_query_parameter: 'ae2f9e220b0d4ce99598e4e431eeef5b'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: '04e4a56f301749cfad097b0377a89c79'
                        key: {
                            application_file: 'c0aad02338684f7499343da5c2fd6044'
                            source_artifact: '5d98d88da2c84d0abc426bdcb46e8d72'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: '0bbda7417ad14f9f991aa3b58c99c3fc'
                        key: {
                            application_file: 'd199c74ccbf54330a09447b95b80283e'
                            source_artifact: '5d98d88da2c84d0abc426bdcb46e8d72'
                        }
                    },
                    {
                        table: 'sys_user_role_contains'
                        id: '19d625b6c55548a9bf0c6d31eedd7820'
                        key: {
                            role: {
                                id: '57d70b372fff433894b6d5c1622751c6'
                                key: {
                                    name: 'x_2352902_palmon.admin'
                                }
                            }
                            contains: {
                                id: 'edc6f28660064115a55ed7e3456e5209'
                                key: {
                                    name: 'x_2352902_palmon.user'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_ui_page'
                        id: '1d1321c7a2c84a57847fd3d20576ccc2'
                        key: {
                            endpoint: 'x_2352902_palmon_dashboard.do'
                        }
                    },
                    {
                        table: 'sys_user_role'
                        id: '57d70b372fff433894b6d5c1622751c6'
                        key: {
                            name: 'x_2352902_palmon.admin'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact'
                        id: '5d98d88da2c84d0abc426bdcb46e8d72'
                        key: {
                            name: 'x_2352902_palmon_dashboard.do - BYOUI Files'
                        }
                    },
                    {
                        table: 'sys_ux_lib_asset'
                        id: '6a95f0cbe384405b9047a8d554be1d16'
                        key: {
                            name: 'x_2352902_palmon/main.js.map'
                        }
                    },
                    {
                        table: 'sys_ws_query_parameter_map'
                        id: '7f64c54bf9c047b28a3e15a731be1b34'
                        key: {
                            web_service_operation: 'ca7a722ecc944ac6bd76161fa5d08a2e'
                            web_service_query_parameter: '1158cbc76d994009b4d42e8a8eb79869'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: '8342a184eac248aa97e5b08b76a52376'
                        key: {
                            application_file: '6a95f0cbe384405b9047a8d554be1d16'
                            source_artifact: '5d98d88da2c84d0abc426bdcb46e8d72'
                        }
                    },
                    {
                        table: 'sys_ux_lib_asset'
                        id: '8b24cf5636ba4a3aa5707debb3f543a1'
                        key: {
                            name: 'x_2352902_palmon/vendor-react-dom--55da69dc'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: 'a2bba1f45f2840558815da9d90cacbb0'
                        key: {
                            application_file: '1d1321c7a2c84a57847fd3d20576ccc2'
                            source_artifact: '5d98d88da2c84d0abc426bdcb46e8d72'
                        }
                    },
                    {
                        table: 'sys_ws_query_parameter_map'
                        id: 'a6a951d6927344c6bcbd8968f27664b3'
                        key: {
                            web_service_operation: '5fc95cf536bc43bcb4c48814eeaa00f2'
                            web_service_query_parameter: '81c786c6745e4186936b1a3cfcc60369'
                        }
                    },
                    {
                        table: 'sys_ws_query_parameter_map'
                        id: 'a7ba3b1e56a04199a352f65a649a2500'
                        key: {
                            web_service_operation: '18df1f2fe7c9413385c554dd7e967777'
                            web_service_query_parameter: '304e1945d32249929e5a97f67f67d8d8'
                        }
                    },
                    {
                        table: 'sys_ws_query_parameter_map'
                        id: 'b3c515b432734d2db94978b08f3c3918'
                        key: {
                            web_service_operation: '48e1a0b59e8f40d092c23090dea5ec4b'
                            web_service_query_parameter: '523f93c1740b489bba39aa05f0cb322d'
                        }
                    },
                    {
                        table: 'sys_ui_page'
                        id: 'c01e526f87d64609907240eec30b7f3c'
                        key: {
                            endpoint: 'x_2352902_palmon_privacy.do'
                        }
                    },
                    {
                        table: 'sys_ux_lib_asset'
                        id: 'c0aad02338684f7499343da5c2fd6044'
                        key: {
                            name: 'x_2352902_palmon/vendor-react-dom--55da69dc.js.map'
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: 'c126c52912054b6fad9e547b66a0c4d4'
                        key: {
                            application_file: '8b24cf5636ba4a3aa5707debb3f543a1'
                            source_artifact: '5d98d88da2c84d0abc426bdcb46e8d72'
                        }
                    },
                    {
                        table: 'sys_ux_lib_asset'
                        id: 'd199c74ccbf54330a09447b95b80283e'
                        key: {
                            name: 'x_2352902_palmon/main'
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: 'd4e40e117f684dbcb05ff6e40b9a003d'
                        key: {
                            sys_security_acl: '793cdc00ea2047249bbd51266dab3715'
                            sys_user_role: {
                                id: '57d70b372fff433894b6d5c1622751c6'
                                key: {
                                    name: 'x_2352902_palmon.admin'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_user_role'
                        id: 'edc6f28660064115a55ed7e3456e5209'
                        key: {
                            name: 'x_2352902_palmon.user'
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: 'ff7f7dee1a6c46628c23a93e8c6ebf46'
                        key: {
                            sys_security_acl: '793cdc00ea2047249bbd51266dab3715'
                            sys_user_role: {
                                id: 'edc6f28660064115a55ed7e3456e5209'
                                key: {
                                    name: 'x_2352902_palmon.user'
                                }
                            }
                        }
                    },
                ]
            }
        }
    }
}
