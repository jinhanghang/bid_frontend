<template>
  <div class="member-admin-page">

    <el-tabs v-model="activeTab" class="admin-tabs">
      <el-tab-pane label="企业管理" name="enterprises">
        <div class="toolbar enterprise-toolbar">
          <el-input v-model="enterpriseQuery.keyword" placeholder="搜索企业名称 / 信用代码 / 联系人 / 电话" clearable @keyup.enter="searchEnterprises" />
          <el-select v-model="enterpriseQuery.status" placeholder="企业状态" clearable>
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>
          <el-button type="primary" @click="searchEnterprises">搜索</el-button>
          <el-button @click="resetEnterpriseSearch">重置</el-button>
        </div>
        <el-table v-loading="enterpriseLoading" :data="enterprises" class="ui-table" height="520">
          <el-table-column prop="enterpriseName" label="企业名称" min-width="190" show-overflow-tooltip />
          <el-table-column prop="creditCode" label="统一社会信用代码" min-width="180" show-overflow-tooltip />
          <el-table-column prop="administratorNames" label="企业管理员" min-width="130" show-overflow-tooltip>
            <template #default="{ row }">{{ row.administratorNames || '-' }}</template>
          </el-table-column>
          <el-table-column prop="contactName" label="联系人" min-width="110"><template #default="{ row }">{{ row.contactName || '-' }}</template></el-table-column>
          <el-table-column prop="contactPhone" label="联系电话" min-width="130"><template #default="{ row }">{{ row.contactPhone || '-' }}</template></el-table-column>
          <el-table-column prop="memberCount" label="成员数" width="90"><template #default="{ row }">{{ Number(row.memberCount || 0) }}</template></el-table-column>
          <el-table-column label="状态" width="90"><template #default="{ row }"><el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '启用' : '停用' }}</el-tag></template></el-table-column>
          <el-table-column prop="createTime" label="注册时间" min-width="165" />
          <el-table-column label="操作" width="90" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openEnterpriseDetail(row)">详情</el-button></template></el-table-column>
        </el-table>
        <PageFooterPager
          :total="enterprisePager.total"
          v-model:page="enterprisePager.current"
          v-model:size="enterprisePager.size"
          @change="loadEnterprises"
        />
      </el-tab-pane>

      <el-tab-pane label="套餐管理" name="plans">
        <div class="toolbar">
          <el-button type="primary" @click="openPlanDialog()">新增套餐</el-button>
        </div>
        <el-table :data="plans" class="ui-table" height="560">
          <el-table-column prop="planCode" label="套餐编码" width="140" />
          <el-table-column prop="planName" label="套餐名称" min-width="140" />
          <el-table-column label="类型" width="100">
            <template #default="{ row }"><el-tag>{{ planTypeText(row.planType) }}</el-tag></template>
          </el-table-column>
          <el-table-column label="价格" width="110">
            <template #default="{ row }">¥{{ Number(row.price || 0).toFixed(2) }}</template>
          </el-table-column>
          <el-table-column label="赠送字数" width="130">
            <template #default="{ row }">{{ formatNumber(row.wordQuota) }}</template>
          </el-table-column>
          <el-table-column prop="durationDays" label="有效天数" width="100" />
          <el-table-column label="状态" width="90">
            <template #default="{ row }"><el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '启用' : '停用' }}</el-tag></template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="220" show-overflow-tooltip />
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openPlanDialog(row)">编辑</el-button>
              <el-button link type="danger" @click="removePlan(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <el-tab-pane label="充值订单" name="orders">
        <div class="toolbar">
          <el-input v-model="orderQuery.keyword" placeholder="搜索订单号 / 套餐" clearable @keyup.enter="loadOrders" />
          <el-select v-model="orderQuery.status" placeholder="订单状态" clearable>
            <el-option label="待确认" value="created" />
            <el-option label="已到账" value="paid" />
            <el-option label="已关闭" value="closed" />
          </el-select>
          <el-button type="primary" @click="searchOrders">搜索</el-button>
        </div>
        <el-table :data="orders" class="ui-table" height="520">
          <el-table-column prop="orderNo" label="订单号" min-width="180" show-overflow-tooltip />
          <el-table-column prop="planName" label="套餐" min-width="130" show-overflow-tooltip />
          <el-table-column label="赠送字数" width="130"><template #default="{ row }">{{ formatNumber(row.grantWords) }}</template></el-table-column>
          <el-table-column label="金额" width="110"><template #default="{ row }">¥{{ Number(row.amount || 0).toFixed(2) }}</template></el-table-column>
          <el-table-column label="状态" width="100"><template #default="{ row }"><el-tag :type="orderStatusType(row.status)">{{ orderStatusText(row.status) }}</el-tag></template></el-table-column>
          <el-table-column prop="createTime" label="创建时间" min-width="160" />
          <el-table-column prop="payTime" label="到账时间" min-width="160" />
          <el-table-column label="操作" width="130" fixed="right">
            <template #default="{ row }">
              <el-button v-if="row.status !== 'paid'" link type="primary" @click="confirmPaid(row)">确认到账</el-button>
              <span v-else class="muted">已处理</span>
            </template>
          </el-table-column>
        </el-table>
        <PageFooterPager
          :total="orderPager.total"
          v-model:page="orderPager.current"
          v-model:size="orderPager.size"
          @change="loadOrders"
        />
      </el-tab-pane>

      <el-tab-pane label="用户额度管理" name="accounts">
        <div class="toolbar">
          <el-input v-model="accountQuery.keyword" placeholder="搜索用户 / 手机号 / 企业" clearable @keyup.enter="searchAccounts" />
          <el-button type="primary" @click="searchAccounts">搜索</el-button>
          <el-button type="success" @click="openGift()">赠送字数</el-button>
        </div>
        <el-table :data="accounts" class="ui-table" height="520">
          <el-table-column prop="fullName" label="姓名" min-width="120" />
          <el-table-column prop="phone" label="手机号" min-width="130" />
          <el-table-column prop="enterpriseName" label="企业" min-width="160" show-overflow-tooltip />
          <el-table-column label="剩余总字数" width="130"><template #default="{ row }">{{ formatNumber(row.availableWords) }}</template></el-table-column>
          <el-table-column label="免费剩余" width="120"><template #default="{ row }">{{ formatNumber(row.freeRemainWords) }}</template></el-table-column>
          <el-table-column label="付费剩余" width="140">
            <template #header>
              <span>付费剩余</span>
              <el-tooltip content="付费剩余=有效付费套餐、企业套餐、后台增加额度的剩余额度；不包含免费额度和预占释放额度" placement="top">
                <span class="quota-help">?</span>
              </el-tooltip>
            </template>
            <template #default="{ row }">{{ formatNumber(row.paidRemainWords) }}</template>
          </el-table-column>
          <el-table-column prop="memberExpireTime" label="会员到期" min-width="160" />
          <el-table-column label="操作" width="120" fixed="right">
            <template #default="{ row }"><el-button link type="primary" @click="openGift(row)">赠送字数</el-button></template>
          </el-table-column>
        </el-table>
        <PageFooterPager
          :total="accountPager.total"
          v-model:page="accountPager.current"
          v-model:size="accountPager.size"
          @change="loadAccounts"
        />
      </el-tab-pane>

      <el-tab-pane label="消耗流水" name="logs">
        <div class="toolbar">
          <el-input v-model="logQuery.keyword" placeholder="搜索场景 / 业务 / 备注" clearable @keyup.enter="loadLogs" />
          <el-button type="primary" @click="searchLogs">搜索</el-button>
          <el-button plain @click="openQuotaAudit">额度核对</el-button>
          <el-tooltip content="只读检查，不会修改任何额度；用于排查余额、流水链路、预占未结算等异常" placement="top">
            <el-button link type="primary">怎么用</el-button>
          </el-tooltip>
        </div>
        <el-table :data="logs" class="ui-table" height="520">
          <el-table-column prop="userId" label="用户ID" width="90" show-overflow-tooltip />
          <el-table-column label="场景" width="110">
            <template #default="{ row }"><el-tag effect="plain">{{ quotaSceneText(row.scene) }}</el-tag></template>
          </el-table-column>
          <el-table-column label="业务类型" width="130">
            <template #default="{ row }">{{ bizTypeText(row.bizType) }}</template>
          </el-table-column>
          <el-table-column label="变动字数" width="120"><template #default="{ row }"><span :class="Number(row.words || 0) >= 0 ? 'plus' : 'minus'">{{ Number(row.words || 0) > 0 ? '+' : '' }}{{ formatNumber(row.words) }}</span></template></el-table-column>
          <el-table-column prop="beforeWords" label="变动前" width="110" />
          <el-table-column prop="afterWords" label="变动后" width="110" />
          <el-table-column prop="remark" label="说明" min-width="220" show-overflow-tooltip />
          <el-table-column prop="operatorName" label="操作管理员" min-width="120" show-overflow-tooltip />
          <el-table-column prop="createTime" label="时间" min-width="160" />
        </el-table>
        <PageFooterPager
          :total="logPager.total"
          v-model:page="logPager.current"
          v-model:size="logPager.size"
          @change="loadLogs"
        />
      </el-tab-pane>

      <el-tab-pane label="消耗统计" name="stats">
        <div class="toolbar stats-toolbar">
          <el-date-picker
            v-model="usageStatsQuery.dates"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
          />
          <el-select v-model="usageStatsQuery.scene" placeholder="业务场景" clearable>
            <el-option v-for="item in sceneOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-button type="primary" :loading="usageStatsLoading" @click="loadUsageStats">刷新统计</el-button>
        </div>
        <div class="usage-summary-grid">
          <div><span>消耗字数</span><strong>{{ formatNumber(usageStats.consumeWords) }}</strong></div>
          <div><span>返还/增加</span><strong>{{ formatNumber(usageStats.refundWords) }}</strong></div>
          <div><span>净消耗</span><strong>{{ formatNumber(usageStats.netWords) }}</strong></div>
          <div><span>流水条数</span><strong>{{ formatNumber(usageStats.callCount) }}</strong></div>
          <div><span>涉及用户</span><strong>{{ formatNumber(usageStats.consumeUserCount) }}</strong></div>
          <div><span>涉及项目</span><strong>{{ formatNumber(usageStats.consumeProjectCount) }}</strong></div>
        </div>
        <div class="usage-panel-grid">
          <div class="usage-panel">
            <div class="panel-title">按业务场景</div>
            <el-table :data="usageStats.byScene || []" class="ui-table" height="280" v-loading="usageStatsLoading">
              <el-table-column prop="name" label="场景" min-width="150"><template #default="{ row }">{{ quotaSceneText(row.groupKey || row.groupName) }}</template></el-table-column>
              <el-table-column label="净消耗" width="120"><template #default="{ row }">{{ formatNumber(row.netWords) }}</template></el-table-column>
              <el-table-column prop="callCount" label="条数" width="90" />
            </el-table>
          </div>
          <div class="usage-panel">
            <div class="panel-title">按业务类型</div>
            <el-table :data="usageStats.byBizType || []" class="ui-table" height="280" v-loading="usageStatsLoading">
              <el-table-column prop="name" label="类型" min-width="150"><template #default="{ row }">{{ bizTypeText(row.groupKey || row.groupName) }}</template></el-table-column>
              <el-table-column label="净消耗" width="120"><template #default="{ row }">{{ formatNumber(row.netWords) }}</template></el-table-column>
              <el-table-column prop="callCount" label="条数" width="90" />
            </el-table>
          </div>
        </div>
        <div class="usage-panel">
          <div class="panel-title">用户消耗排行</div>
          <el-table :data="usageStats.topUsers || []" class="ui-table" height="300" v-loading="usageStatsLoading">
            <el-table-column prop="groupName" label="用户" min-width="130" show-overflow-tooltip />
            <el-table-column prop="groupKey" label="企业" min-width="180" show-overflow-tooltip />
            <el-table-column label="净消耗" width="130"><template #default="{ row }">{{ formatNumber(row.netWords) }}</template></el-table-column>
            <el-table-column prop="callCount" label="条数" width="90" />
          </el-table>
        </div>
      </el-tab-pane>

      <el-tab-pane v-if="canManageModels" label="安全检查" name="security">
        <div class="toolbar">
          <el-button type="primary" :loading="securityAuditLoading" @click="loadSecurityAudit">刷新安全检查</el-button>
          <el-tag :type="securityStatusType(securityAudit.overallStatus)">{{ securityAudit.overallStatus || '未检查' }}</el-tag>
        </div>
        <el-alert
          type="warning"
          :closable="false"
          show-icon
          class="model-alert"
          title="安全检查只做部署前体检，不替代真实渗透测试；文件预览/下载仍必须走后端权限校验和 OSS 临时签名。"
        />
        <el-table :data="securityAudit.items || []" class="ui-table" height="560" v-loading="securityAuditLoading">
          <el-table-column prop="category" label="模块" width="150" />
          <el-table-column prop="item" label="检查项" min-width="170" show-overflow-tooltip />
          <el-table-column label="结果" width="100"><template #default="{ row }"><el-tag :type="securityStatusType(row.status)">{{ row.status }}</el-tag></template></el-table-column>
          <el-table-column prop="detail" label="说明" min-width="260" show-overflow-tooltip />
          <el-table-column prop="suggestion" label="建议" min-width="280" show-overflow-tooltip />
        </el-table>
      </el-tab-pane>

      <el-tab-pane v-if="canManageModels" label="模型管理" name="models">
        <el-alert
          type="info"
          :closable="false"
          show-icon
          class="model-alert model-compact-help"
          title="模型列表维护用户创建AI文档、AI标书时可选择的模型；运行策略只控制各调用场景的并发、超时和同模型重试，不会切换用户锁定的模型。"
        />

        <el-tabs v-model="modelManageTab" class="model-manage-tabs">
          <el-tab-pane label="模型列表" name="list">
            <div class="toolbar model-toolbar">
              <el-input v-model="modelQuery.keyword" placeholder="搜索显示名称 / 服务商 / 模型 / 备注" clearable @keyup.enter="searchModels" />
              <el-select v-model="modelQuery.modelType" placeholder="模型类型" clearable>
                <el-option label="Chat" value="chat" />
                <el-option label="Rerank" value="rerank" />
              </el-select>
              <el-button type="primary" @click="searchModels">搜索</el-button>
              <el-button type="primary" plain @click="openModelDialog()">新增模型</el-button>
            </div>

            <el-table :data="models" class="ui-table" height="500" v-loading="modelLoading">
              <el-table-column prop="provider" label="服务商" width="110" />
              <el-table-column prop="displayName" label="显示名称" min-width="150" show-overflow-tooltip />
              <el-table-column prop="modelName" label="模型名称" min-width="210" show-overflow-tooltip />
              <el-table-column label="类型" width="100">
                <template #default="{ row }"><el-tag>{{ modelTypeText(row.modelType) }}</el-tag></template>
              </el-table-column>
              <el-table-column label="默认" width="80">
                <template #default="{ row }"><el-tag v-if="row.defaultFlag === 1" type="success">默认</el-tag><span v-else class="muted">-</span></template>
              </el-table-column>
              <el-table-column label="状态" width="90">
                <template #default="{ row }"><el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '启用' : '停用' }}</el-tag></template>
              </el-table-column>
              <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
              <el-table-column label="操作" width="130" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openModelDialog(row)">编辑</el-button>
                  <el-button link type="danger" @click="removeModel(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
            <PageFooterPager
              :total="modelPager.total"
              v-model:page="modelPager.current"
              v-model:size="modelPager.size"
              @change="loadModels"
            />
          </el-tab-pane>

          <el-tab-pane label="运行策略" name="routes">
            <div class="route-panel-head route-panel-head-flat">
              <div>
                <strong>AI运行策略</strong>
                <p>按调用场景配置并发、超时和同一锁定模型的重试次数，不决定或切换实际模型。</p>
              </div>
              <el-button type="primary" plain @click="openRouteDialog()">新增策略</el-button>
            </div>
            <div class="toolbar route-toolbar">
              <el-select v-model="routeQuery.routeType" placeholder="调用场景" clearable>
                <el-option v-for="item in sceneOptions" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
              <el-select v-model="routeQuery.enabled" placeholder="状态" clearable>
                <el-option label="启用" :value="1" />
                <el-option label="停用" :value="0" />
              </el-select>
              <el-button type="primary" @click="searchRoutes">搜索策略</el-button>
            </div>
            <el-table :data="modelRoutes" class="ui-table" height="500" v-loading="routeLoading">
              <el-table-column prop="routeName" label="调用场景" min-width="150" show-overflow-tooltip />
              <el-table-column prop="concurrencyLimit" label="并发" width="80" />
              <el-table-column label="超时" width="90"><template #default="{ row }">{{ row.timeoutSeconds || '-' }}秒</template></el-table-column>
              <el-table-column prop="retryTimes" label="重试" width="80" />
              <el-table-column label="状态" width="90">
                <template #default="{ row }"><el-tag :type="row.enabled === 1 ? 'success' : 'info'">{{ row.enabled === 1 ? '启用' : '停用' }}</el-tag></template>
              </el-table-column>
              <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
              <el-table-column label="操作" width="130" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openRouteDialog(row)">编辑</el-button>
                  <el-button link type="danger" @click="removeRoute(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
            <PageFooterPager
              :total="routePager.total"
              v-model:page="routePager.current"
              v-model:size="routePager.size"
              @change="loadRoutes"
            />
          </el-tab-pane>
        </el-tabs>
      </el-tab-pane>

    </el-tabs>

    <el-dialog v-model="enterpriseDetail.visible" title="企业详情" width="760px">
      <el-descriptions v-if="enterpriseDetail.row" :column="2" border>
        <el-descriptions-item label="企业名称" :span="2">{{ enterpriseDetail.row.enterpriseName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="统一信用代码">{{ enterpriseDetail.row.creditCode || '-' }}</el-descriptions-item>
        <el-descriptions-item label="企业状态">{{ enterpriseDetail.row.status === 1 ? '启用' : '停用' }}</el-descriptions-item>
        <el-descriptions-item label="法定代表人">{{ enterpriseDetail.row.legalPerson || '-' }}</el-descriptions-item>
        <el-descriptions-item label="企业管理员">{{ enterpriseDetail.row.administratorNames || '-' }}</el-descriptions-item>
        <el-descriptions-item label="联系人">{{ enterpriseDetail.row.contactName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="联系电话">{{ enterpriseDetail.row.contactPhone || '-' }}</el-descriptions-item>
        <el-descriptions-item label="邮箱">{{ enterpriseDetail.row.email || '-' }}</el-descriptions-item>
        <el-descriptions-item label="成员数量">{{ Number(enterpriseDetail.row.memberCount || 0) }}</el-descriptions-item>
        <el-descriptions-item label="企业地址" :span="2">{{ enterpriseDetail.row.address || '-' }}</el-descriptions-item>
        <el-descriptions-item label="注册时间">{{ enterpriseDetail.row.createTime || '-' }}</el-descriptions-item>
        <el-descriptions-item label="更新时间">{{ enterpriseDetail.row.updateTime || '-' }}</el-descriptions-item>
        <el-descriptions-item label="备注" :span="2">{{ enterpriseDetail.row.remark || '-' }}</el-descriptions-item>
      </el-descriptions>
    </el-dialog>

    <el-dialog v-model="planDialog.visible" :title="planDialog.form.id ? '编辑套餐' : '新增套餐'" width="680px" destroy-on-close>
      <el-form :model="planDialog.form" label-width="100px">
        <el-form-item label="套餐编码"><el-input v-model="planDialog.form.planCode" placeholder="如 MONTHLY" /></el-form-item>
        <el-form-item label="套餐名称"><el-input v-model="planDialog.form.planName" /></el-form-item>
        <el-form-item label="套餐类型">
          <el-select v-model="planDialog.form.planType" style="width: 100%">
            <el-option label="免费" value="free" />
            <el-option label="包月" value="monthly" />
            <el-option label="包年" value="yearly" />
            <el-option label="企业版" value="enterprise" />
          </el-select>
        </el-form-item>
        <el-form-item label="价格"><el-input-number v-model="planDialog.form.price" :min="0" :precision="2" style="width: 100%" /></el-form-item>
        <el-form-item label="赠送字数"><el-input-number v-model="planDialog.form.wordQuota" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="有效天数"><el-input-number v-model="planDialog.form.durationDays" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="planDialog.form.sortNo" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="状态"><el-switch v-model="planDialog.form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="planDialog.form.remark" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="planDialog.visible = false">取消</el-button>
        <el-button type="primary" @click="savePlan">保存</el-button>
      </template>
    </el-dialog>


    <el-dialog v-model="modelDialog.visible" :title="modelDialog.form.id ? '编辑模型配置' : '新增模型配置'" width="820px" top="8vh" destroy-on-close>
      <el-alert type="warning" :closable="false" show-icon class="model-alert">
        模型名称、接口地址、密钥引用仅超级管理员可见。启用的 Chat 模型会供用户在创建AI文档、AI标书时选择，创建后锁定且不会被运行策略替换。
      </el-alert>
      <el-form :model="modelDialog.form" label-width="110px" class="model-form">
        <el-row :gutter="14">
          <el-col :span="12"><el-form-item label="服务商"><el-input v-model="modelDialog.form.provider" placeholder="如 bailian" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="模型名称"><el-input v-model="modelDialog.form.modelName" placeholder="如 qwen-plus / qwen-max" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="显示名称"><el-input v-model="modelDialog.form.displayName" placeholder="如 千问增强版 / 豆包极速版" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="模型类型">
            <el-select v-model="modelDialog.form.modelType" style="width: 100%">
              <el-option label="Chat：文本生成主链路" value="chat" />
              <el-option label="Rerank：知识库排序预留" value="rerank" />
            </el-select>
          </el-form-item></el-col>
          <el-col :span="12"><el-form-item label="默认模型">
            <div class="switch-line">
              <el-switch v-model="modelDialog.form.defaultFlag" :active-value="1" :inactive-value="0" />
              <span class="form-tip">作为全局兜底，只允许一个默认模型</span>
            </div>
          </el-form-item></el-col>
          <el-col :span="12"><el-form-item label="API地址"><el-input v-model="modelDialog.form.apiBase" placeholder="为空使用 application.yml" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="密钥引用"><el-input v-model="modelDialog.form.apiKeyRef" placeholder="如 DASHSCOPE_API_KEY" /></el-form-item></el-col>
          <el-col v-if="modelDialog.form.modelType === 'chat'" :span="12"><el-form-item label="默认输出Token"><el-input-number v-model="modelDialog.form.maxTokens" :min="1" :max="modelDialog.form.maxOutputTokens || undefined" :precision="0" :step="1024" style="width:100%" /></el-form-item></el-col>
          <el-col v-if="modelDialog.form.modelType === 'chat'" :span="12"><el-form-item label="最大输出上限"><el-input-number v-model="modelDialog.form.maxOutputTokens" :min="1" :precision="0" :step="1024" style="width:100%" /></el-form-item></el-col>
          <el-col v-if="modelDialog.form.modelType === 'chat'" :span="24"><p class="form-tip">单位为Token，按服务商支持值填写。整文件检查默认申请32768，实际请求受最大输出上限限制；上限4096会将请求限制为4096。提高上限时，可保持默认输出值不变。</p></el-col>
          <el-col :span="12"><el-form-item label="排序"><el-input-number v-model="modelDialog.form.sortNo" :min="0" style="width: 100%" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="状态"><el-switch v-model="modelDialog.form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" /></el-form-item></el-col>
          <el-col :span="24"><el-form-item label="备注"><el-input v-model="modelDialog.form.remark" type="textarea" :rows="3" placeholder="建议写清楚模型成本、速度、上下文能力或稳定性说明" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="modelDialog.visible = false">取消</el-button>
        <el-button type="primary" @click="saveModel">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="routeDialog.visible" :title="routeDialog.form.id ? '编辑运行策略' : '新增运行策略'" width="680px" destroy-on-close>
      <el-alert type="info" :closable="false" show-icon class="model-alert">
        运行策略只控制调用场景的并发、超时和同一锁定模型的重试次数，不会更换用户创建文档或标书时选择的模型。
      </el-alert>
      <el-form :model="routeDialog.form" label-width="110px" class="model-form">
        <el-row :gutter="14">
          <el-col :span="12"><el-form-item label="调用场景">
            <el-select v-model="routeDialog.form.routeType" style="width: 100%">
              <el-option v-for="item in sceneOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item></el-col>
          <el-col :span="8"><el-form-item label="并发上限"><el-input-number v-model="routeDialog.form.concurrencyLimit" :min="1" :max="100" style="width: 100%" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="超时秒数"><el-input-number v-model="routeDialog.form.timeoutSeconds" :min="30" :max="900" style="width: 100%" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="重试次数"><el-input-number v-model="routeDialog.form.retryTimes" :min="0" :max="3" style="width: 100%" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="状态"><el-switch v-model="routeDialog.form.enabled" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" /></el-form-item></el-col>
          <el-col :span="24"><el-form-item label="备注"><el-input v-model="routeDialog.form.remark" type="textarea" :rows="3" placeholder="建议写清楚该场景并发、超时或重试参数的设置原因" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="routeDialog.visible = false">取消</el-button>
        <el-button type="primary" @click="saveRoute">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="diagnoseDialog.visible" title="模型配置体检" width="1080px" destroy-on-close>
      <el-alert type="info" :closable="false" show-icon class="model-alert">
        体检不会真实调用大模型，只检查当前配置在 AI文档、AI标书、知识库问答等场景下最终会命中哪个 Chat 模型。
      </el-alert>
      <el-table v-loading="diagnoseDialog.loading" :data="diagnoseDialog.records" class="ui-table" height="560">
        <el-table-column prop="sceneName" label="业务场景" min-width="170" show-overflow-tooltip />
        <el-table-column prop="aiLevelName" label="AI等级" width="90" />
        <el-table-column prop="effectiveRule" label="命中规则" min-width="150" />
        <el-table-column prop="provider" label="服务商" width="100" />
        <el-table-column prop="modelName" label="模型名称" min-width="210" show-overflow-tooltip />
        <el-table-column label="状态" width="100">
          <template #default="{ row }"><el-tag :type="diagnoseStatusType(row.status)">{{ diagnoseStatusText(row.status) }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="warning" label="提示" min-width="260" show-overflow-tooltip />
      </el-table>
      <template #footer>
        <el-button @click="diagnoseDialog.visible = false">关闭</el-button>
        <el-button type="primary" @click="loadDiagnose">重新体检</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="adjustDialog.visible" title="赠送用户可用字数" width="560px" destroy-on-close>
      <el-alert type="info" :closable="false" show-icon>赠送后立即生效，并自动写入“管理员赠送”额度流水。</el-alert>
      <el-form :model="adjustDialog.form" label-width="105px" style="margin-top: 16px">
        <el-form-item label="选择用户" required>
          <el-select v-model="adjustDialog.userId" filterable remote reserve-keyword :remote-method="searchGiftUsers" :loading="adjustDialog.searching" placeholder="按姓名、手机号或企业搜索" style="width: 100%" @change="selectGiftUser">
            <el-option v-for="item in adjustDialog.options" :key="item.userId" :label="userOptionLabel(item)" :value="item.userId" />
          </el-select>
        </el-form-item>
        <el-form-item label="当前可用字数"><el-input :model-value="formatNumber(adjustDialog.user?.availableWords || 0)" disabled /></el-form-item>
        <el-form-item label="赠送字数" required><el-input-number v-model="adjustDialog.form.words" :min="1" :step="10000" :precision="0" style="width: 100%" /></el-form-item>
        <el-form-item label="有效期">
          <el-radio-group v-model="adjustDialog.validity"><el-radio value="permanent">永久有效</el-radio><el-radio value="specified">指定日期</el-radio></el-radio-group>
          <el-date-picker v-if="adjustDialog.validity === 'specified'" v-model="adjustDialog.form.expireTime" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss" placeholder="选择到期时间" style="width: 100%; margin-top: 10px" />
        </el-form-item>
        <el-form-item label="赠送原因" required><el-input v-model="adjustDialog.form.remark" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="例如：活动赠送、客户补偿、测试额度" /></el-form-item>
        <el-form-item label="赠送后预计"><strong class="plus">{{ formatNumber(giftAfterWords) }} 字</strong></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustDialog.visible = false">取消</el-button>
        <el-button type="primary" @click="submitAdjust">确认赠送</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="auditDialog.visible" title="额度消耗流水核对" width="1080px" destroy-on-close>
      <div v-loading="auditDialog.loading" class="quota-audit-box">
        <div class="quota-audit-guide">
          <div>
            <strong>这个功能怎么用</strong>
            <p>这是管理员排查额度异常的只读工具，不会自动修改用户额度。正常情况下打开后显示“核对通过”；出现异常时按下面明细处理。</p>
          </div>
          <ul>
            <li><b>余额异常</b>：用户权益表余额与最后一条额度流水余额不一致。</li>
            <li><b>链路异常</b>：同一用户流水 before/after 没有首尾衔接，通常和并发扣减或手工改数有关。</li>
            <li><b>负数权益</b>：会员权益剩余额度小于 0，需要检查扣减逻辑。</li>
            <li><b>未结算预占</b>：AI 任务预占额度超过 120 分钟仍未结算或释放。</li>
          </ul>
        </div>
        <template v-if="auditDialog.result">
          <el-alert
            :title="auditDialog.result.conclusion || '核对完成'"
            :type="totalAuditIssueCount > 0 ? 'warning' : 'success'"
            show-icon
            :closable="false"
          />
          <div class="audit-summary-grid">
            <div><span>用户数</span><strong>{{ formatNumber(auditDialog.result.userCount) }}</strong></div>
            <div><span>流水数</span><strong>{{ formatNumber(auditDialog.result.logRecordCount) }}</strong></div>
            <div><span>余额异常</span><strong>{{ formatNumber(auditDialog.result.balanceIssueCount) }}</strong></div>
            <div><span>链路异常</span><strong>{{ formatNumber(auditDialog.result.chainIssueCount) }}</strong></div>
            <div><span>负数权益</span><strong>{{ formatNumber(auditDialog.result.negativeMemberIssueCount) }}</strong></div>
            <div><span>未结算预占</span><strong>{{ formatNumber(auditDialog.result.openReservationIssueCount) }}</strong></div>
          </div>

          <div v-if="totalAuditIssueCount === 0" class="audit-ok-tip">
            当前无需处理。后续如果出现“用户说额度不对、AI生成失败但额度被占用、重复扣减”等情况，再打开本工具重新核对。
          </div>

          <div class="audit-section-title">用户额度异常</div>
          <el-table :data="auditDialog.result.userIssues || []" class="ui-table" height="240" empty-text="暂无用户额度异常">
            <el-table-column label="类型" width="170">
              <template #default="{ row }">{{ quotaIssueTypeText(row.issueType) }}</template>
            </el-table-column>
            <el-table-column prop="fullName" label="姓名" width="120" show-overflow-tooltip />
            <el-table-column prop="phone" label="手机号" width="130" show-overflow-tooltip />
            <el-table-column prop="actualAvailableWords" label="权益余额" width="110" />
            <el-table-column prop="latestLogAfterWords" label="流水余额" width="110" />
            <el-table-column prop="detail" label="说明" min-width="280" show-overflow-tooltip />
          </el-table>

          <div class="audit-section-title">预占额度异常</div>
          <el-table :data="auditDialog.result.reservationIssues || []" class="ui-table" height="220" empty-text="暂无未结算预占异常">
            <el-table-column label="业务类型" width="130">
              <template #default="{ row }">{{ bizTypeText(row.bizType) }}</template>
            </el-table-column>
            <el-table-column prop="bizId" label="业务ID" width="190" show-overflow-tooltip />
            <el-table-column prop="reserveWords" label="预占字数" width="110" />
            <el-table-column prop="reserveTime" label="预占时间" width="170" />
            <el-table-column prop="detail" label="说明" min-width="300" show-overflow-tooltip />
          </el-table>
        </template>
      </div>
      <template #footer>
        <el-button @click="auditDialog.visible = false">关闭</el-button>
        <el-button type="primary" :loading="auditDialog.loading" @click="runQuotaAudit">重新核对</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from '@/plugins/element-plus-api'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import PageFooterPager from '@/components/PageFooterPager.vue'
import { pageEnterprises } from '@/api/enterprise'
import {
  adjustMemberQuota,
  auditQuotaUsageLogs,
  confirmMemberOrderPaid,
  createMemberPlan,
  deleteMemberPlan,
  pageAdminQuotaLogs,
  pageMemberAccounts,
  pageMemberOrders,
  pageMemberPlanManage,
  getQuotaUsageStats,
  getSecurityAuditReport,
  updateMemberPlan
} from '@/api/member'
import {
  createAiModel,
  createAiModelRoute,
  deleteAiModel,
  deleteAiModelRoute,
  diagnoseAiModels,
  listAiModels,
  pageAiModelRoutes,
  pageAiModels,
  previewAiModel,
  updateAiModel,
  updateAiModelRoute
} from '@/api/aiModel'

const route = useRoute()
const auth = useAuthStore()
const activeTab = ref(route.query?.tab === 'models' ? 'models' : 'enterprises')
const modelManageTab = ref(route.query?.modelTab === 'routes' ? 'routes' : 'list')
const plans = ref([])
const enterprises = ref([])
const orders = ref([])
const accounts = ref([])
const logs = ref([])
const models = ref([])
const modelRoutes = ref([])
const routeModelOptions = ref([])
const usageStatsLoading = ref(false)
const securityAuditLoading = ref(false)
const modelLoading = ref(false)
const routeLoading = ref(false)
const enterpriseLoading = ref(false)
const usageStats = ref({})
const securityAudit = ref({ status: '', items: [] })

const orderQuery = reactive({ keyword: '', status: '' })
const enterpriseQuery = reactive({ keyword: '', status: '' })
const accountQuery = reactive({ keyword: '' })
const logQuery = reactive({ keyword: '' })
const modelQuery = reactive({ keyword: '', modelType: '' })
const routeQuery = reactive({ routeType: '', enabled: '' })
const usageStatsQuery = reactive({ dates: [], scene: '' })

const orderPager = reactive({ current: 1, size: 10, total: 0 })
const enterprisePager = reactive({ current: 1, size: 10, total: 0 })
const accountPager = reactive({ current: 1, size: 10, total: 0 })
const logPager = reactive({ current: 1, size: 10, total: 0 })
const modelPager = reactive({ current: 1, size: 10, total: 0 })
const routePager = reactive({ current: 1, size: 10, total: 0 })

const planDialog = reactive({ visible: false, form: emptyPlan() })
const enterpriseDetail = reactive({ visible: false, row: null })
const adjustDialog = reactive({ visible: false, searching: false, userId: '', user: null, options: [], validity: 'permanent', form: { words: 100000, remark: '', expireTime: null } })
const giftAfterWords = computed(() => Number(adjustDialog.user?.availableWords || 0) + Number(adjustDialog.form.words || 0))
const auditDialog = reactive({ visible: false, loading: false, result: null })
const modelDialog = reactive({ visible: false, form: emptyModel() })
const routeDialog = reactive({ visible: false, form: emptyRoute() })
const diagnoseDialog = reactive({ visible: false, loading: false, records: [] })

const canManageModels = computed(() => {
  const roles = normalizeRoleList(auth.user?.roles || auth.user?.roleCodes || [])
  return roles.includes('SUPERADMIN')
})
const enabledChatModels = computed(() => ((routeModelOptions.value && routeModelOptions.value.length ? routeModelOptions.value : models.value) || []).filter((item) => item.modelType === 'chat' && item.status === 1 && item.deleted !== 1))

const totalAuditIssueCount = computed(() => {
  const r = auditDialog.result || {}
  return Number(r.balanceIssueCount || 0) + Number(r.chainIssueCount || 0) + Number(r.negativeMemberIssueCount || 0) + Number(r.openReservationIssueCount || 0)
})

const sceneOptions = [
  { label: '通用生成', value: 'GENERIC_GENERATE' },
  { label: 'AI文档对话生成', value: 'AI_DOCUMENT_CHAT' },
  { label: 'AI标书对话生成', value: 'AI_BID_CHAT' },
  { label: '方案文件解析', value: 'SOLUTION_PARSE_EXTRACT' },
  { label: '方案目录生成', value: 'SOLUTION_OUTLINE_GENERATE' },
  { label: '编写方向生成', value: 'SOLUTION_DIRECTION_GENERATE' },
  { label: '章节正文生成', value: 'SOLUTION_SECTION_GENERATE' },
  { label: '全文生成', value: 'SOLUTION_FULL_GENERATE' },
  { label: '章节/全文重写', value: 'SOLUTION_REWRITE' },
  { label: 'AI二次审稿', value: 'SOLUTION_AI_REVIEW' },
  { label: '知识库问答', value: 'KNOWLEDGE_RETRIEVAL_SUMMARY' }
]

onMounted(refreshAll)
watch(() => route.query?.tab, (tab) => {
  if (tab === 'models' && canManageModels.value) activeTab.value = 'models'
})

watch(activeTab, (tab) => {
  if (tab === 'enterprises') loadEnterprises()
  if (tab === 'plans') loadPlans()
  if (tab === 'orders') loadOrders()
  if (tab === 'accounts') loadAccounts()
  if (tab === 'logs') loadLogs()
  if (tab === 'stats') loadUsageStats()
  if (tab === 'security' && canManageModels.value) loadSecurityAudit()
  if (tab === 'models' && canManageModels.value) { loadModels(); loadRoutes(); loadRouteModelOptions() }
})

watch(() => modelDialog.form.defaultFlag, (value) => {
  if (value === 1) {
    modelDialog.form.sceneCode = ''
    modelDialog.form.aiLevel = ''
  }
})

async function refreshAll() {
  const jobs = [loadEnterprises(), loadPlans(), loadOrders(), loadAccounts(), loadLogs()]
  if (canManageModels.value) jobs.push(loadModels(), loadRoutes(), loadRouteModelOptions())
  await Promise.all(jobs)
}

async function loadEnterprises() {
  enterpriseLoading.value = true
  try {
    const res = await pageEnterprises({
      current: enterprisePager.current,
      size: enterprisePager.size,
      keyword: enterpriseQuery.keyword || undefined,
      status: enterpriseQuery.status === '' ? undefined : enterpriseQuery.status
    })
    enterprises.value = res?.records || []
    enterprisePager.total = Number(res?.total || 0)
  } finally {
    enterpriseLoading.value = false
  }
}

function searchEnterprises() {
  enterprisePager.current = 1
  loadEnterprises()
}

function resetEnterpriseSearch() {
  enterpriseQuery.keyword = ''
  enterpriseQuery.status = ''
  searchEnterprises()
}

function openEnterpriseDetail(row) {
  enterpriseDetail.row = row ? { ...row } : null
  enterpriseDetail.visible = true
}

async function loadPlans() {
  const res = await pageMemberPlanManage({ current: 1, size: 100 })
  plans.value = (res?.records || []).filter(item => !['ADMIN_ADJUST', 'QUOTA_RELEASE'].includes(String(item.planCode || '').toUpperCase()))
}

async function loadOrders() {
  const res = await pageMemberOrders({ current: orderPager.current, size: orderPager.size, ...orderQuery })
  orders.value = res?.records || []
  orderPager.total = Number(res?.total || 0)
}

function searchOrders() {
  orderPager.current = 1
  loadOrders()
}

async function loadAccounts() {
  const res = await pageMemberAccounts({ current: accountPager.current, size: accountPager.size, keyword: accountQuery.keyword })
  accounts.value = res?.records || []
  accountPager.total = Number(res?.total || 0)
}

function searchAccounts() {
  accountPager.current = 1
  loadAccounts()
}

async function loadLogs() {
  const res = await pageAdminQuotaLogs({ current: logPager.current, size: logPager.size, keyword: logQuery.keyword })
  logs.value = res?.records || []
  logPager.total = Number(res?.total || 0)
}

function searchLogs() {
  logPager.current = 1
  loadLogs()
}

async function loadUsageStats() {
  usageStatsLoading.value = true
  try {
    const [startDate, endDate] = usageStatsQuery.dates || []
    usageStats.value = await getQuotaUsageStats({
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      scene: usageStatsQuery.scene || undefined
    }) || {}
  } finally {
    usageStatsLoading.value = false
  }
}

async function loadSecurityAudit() {
  if (!canManageModels.value) return
  securityAuditLoading.value = true
  try {
    securityAudit.value = await getSecurityAuditReport() || { status: '', items: [] }
  } finally {
    securityAuditLoading.value = false
  }
}

function securityStatusType(status) {
  const value = String(status || '').toUpperCase()
  if (value === 'PASS' || value === 'OK') return 'success'
  if (value === 'WARN') return 'warning'
  if (value === 'FAIL' || value === 'RISK') return 'danger'
  return 'info'
}

async function openQuotaAudit() {
  auditDialog.visible = true
  await runQuotaAudit()
}

async function runQuotaAudit() {
  auditDialog.loading = true
  try {
    auditDialog.result = await auditQuotaUsageLogs({ issueLimit: 200 })
  } finally {
    auditDialog.loading = false
  }
}

async function loadModels() {
  if (!canManageModels.value) return
  modelLoading.value = true
  try {
    const params = {
      current: modelPager.current,
      size: modelPager.size,
      keyword: modelQuery.keyword,
      modelType: modelQuery.modelType
    }
    const res = await pageAiModels(params)
    models.value = res?.records || []
    modelPager.total = Number(res?.total || 0)
  } finally {
    modelLoading.value = false
  }
}

function searchModels() {
  modelPager.current = 1
  loadModels()
}

async function loadRouteModelOptions() {
  if (!canManageModels.value) return
  routeModelOptions.value = await listAiModels({ modelType: 'chat' }) || []
}

async function loadRoutes() {
  if (!canManageModels.value) return
  routeLoading.value = true
  try {
    const params = {
      current: routePager.current,
      size: routePager.size,
      routeType: routeQuery.routeType || undefined,
      enabled: routeQuery.enabled === '' ? undefined : routeQuery.enabled
    }
    const res = await pageAiModelRoutes(params)
    modelRoutes.value = res?.records || []
    routePager.total = Number(res?.total || 0)
  } finally {
    routeLoading.value = false
  }
}

function searchRoutes() {
  routePager.current = 1
  loadRoutes()
}

function emptyPlan() {
  return { planCode: '', planName: '', planType: 'monthly', price: 0, durationDays: 30, wordQuota: 1000000, generateLimitDaily: 0, sortNo: 10, status: 1, remark: '' }
}

function emptyModel() {
  return { provider: 'bailian', modelName: '', displayName: '', modelType: 'chat', sceneCode: '', aiLevel: null, apiBase: '', apiKeyRef: 'DASHSCOPE_API_KEY', temperature: 0.7, maxTokens: 8192, maxOutputTokens: null, sortNo: 10, defaultFlag: 0, status: 1, remark: '' }
}

function emptyRoute() {
  return { routeType: 'SOLUTION_SECTION_GENERATE', concurrencyLimit: 10, timeoutSeconds: 90, maxTokens: null, temperature: null, retryTimes: 1, enabled: 1, sortNo: 10, remark: '' }
}

function openPlanDialog(row) {
  planDialog.form = row ? { ...row } : emptyPlan()
  planDialog.visible = true
}

async function savePlan() {
  if (!planDialog.form.planCode || !planDialog.form.planName) {
    ElMessage.warning('请填写套餐编码和套餐名称')
    return
  }
  if (planDialog.form.id) await updateMemberPlan(planDialog.form.id, planDialog.form)
  else await createMemberPlan(planDialog.form)
  ElMessage.success('保存成功')
  planDialog.visible = false
  await loadPlans()
}

async function removePlan(row) {
  await ElMessageBox.confirm(`确定删除套餐【${row.planName}】吗？`, '删除确认', { type: 'warning' })
  await deleteMemberPlan(row.id)
  ElMessage.success('删除成功')
  await loadPlans()
}

async function confirmPaid(row) {
  await ElMessageBox.confirm(`确认订单【${row.orderNo}】充值到账吗？`, '确认到账', { type: 'success' })
  await confirmMemberOrderPaid(row.id)
  ElMessage.success('充值已到账')
  await Promise.all([loadOrders(), loadAccounts(), loadLogs()])
}

function openGift(row) {
  adjustDialog.user = row || null
  adjustDialog.userId = row?.userId || ''
  adjustDialog.options = row ? [row] : accounts.value.slice(0, 20)
  adjustDialog.validity = 'permanent'
  adjustDialog.form = { words: 100000, remark: '', expireTime: null }
  adjustDialog.visible = true
}

async function searchGiftUsers(keyword) {
  adjustDialog.searching = true
  try {
    const res = await pageMemberAccounts({ current: 1, size: 20, keyword })
    adjustDialog.options = res?.records || []
  } finally { adjustDialog.searching = false }
}

function selectGiftUser(userId) {
  adjustDialog.user = adjustDialog.options.find(item => item.userId === userId) || null
}

function userOptionLabel(item) {
  return `${item.fullName || item.username || '未命名用户'} / ${item.phone || '无手机号'} / ${item.enterpriseName || '无企业'}`
}

async function submitAdjust() {
  if (!adjustDialog.user?.userId) return ElMessage.warning('请选择用户')
  if (!adjustDialog.form.words || adjustDialog.form.words <= 0) return ElMessage.warning('赠送字数必须大于0')
  if (!String(adjustDialog.form.remark || '').trim()) return ElMessage.warning('请填写赠送原因')
  if (adjustDialog.validity === 'specified' && !adjustDialog.form.expireTime) return ElMessage.warning('请选择额度到期时间')
  const payload = { ...adjustDialog.form, expireTime: adjustDialog.validity === 'specified' ? adjustDialog.form.expireTime : null }
  await ElMessageBox.confirm(`确认向“${adjustDialog.user.fullName || adjustDialog.user.phone}”赠送 ${formatNumber(payload.words)} 字吗？赠送后可用字数预计为 ${formatNumber(giftAfterWords.value)} 字。`, '赠送确认', { type: 'warning', confirmButtonText: '确认赠送' })
  await adjustMemberQuota(adjustDialog.user.userId, payload)
  ElMessage.success('赠送成功')
  adjustDialog.visible = false
  await Promise.all([loadAccounts(), loadLogs()])
}


function openModelDialog(row) {
  modelDialog.form = row ? normalizeModelForm(row) : emptyModel()
  modelDialog.visible = true
}

async function saveModel() {
  if (!modelDialog.form.provider || !modelDialog.form.modelName || !modelDialog.form.displayName || !modelDialog.form.modelType) {
    ElMessage.warning('请填写服务商、模型名称、显示名称和模型类型')
    return
  }
  const payload = { ...modelDialog.form }
  if (payload.modelType === 'chat') {
    const ceiling = Number(payload.maxOutputTokens), defaultOutput = Number(payload.maxTokens)
    if (!Number.isInteger(ceiling) || ceiling <= 0 || !Number.isInteger(defaultOutput) || defaultOutput <= 0) {
      ElMessage.warning('请填写有效的默认输出Token和最大输出上限，并确认不超过服务商支持范围')
      return
    }
    if (defaultOutput > ceiling) {
      ElMessage.warning('默认输出Token不能大于最大输出上限')
      return
    }
    payload.maxTokens = defaultOutput
    payload.maxOutputTokens = ceiling
  }
  payload.sceneCode = null
  payload.aiLevel = null
  if (payload.id) await updateAiModel(payload.id, payload)
  else await createAiModel(payload)
  ElMessage.success('模型配置已保存')
  modelDialog.visible = false
  await Promise.all([loadModels(), loadRouteModelOptions()])
}

async function removeModel(row) {
  await ElMessageBox.confirm(`确定删除模型【${row.modelName}】吗？删除后业务不会再选用该模型。`, '删除确认', { type: 'warning' })
  await deleteAiModel(row.id)
  ElMessage.success('删除成功')
  if (models.value.length <= 1 && modelPager.current > 1) {
    modelPager.current -= 1
  }
  await loadModels()
}

function openRouteDialog(row) {
  routeDialog.form = row ? normalizeRouteForm(row) : emptyRoute()
  routeDialog.visible = true
}

function normalizeRouteForm(row = {}) {
  return {
    ...emptyRoute(),
    ...row,
    enabled: row.enabled == null ? 1 : row.enabled
  }
}

async function saveRoute() {
  if (!routeDialog.form.routeType) {
    ElMessage.warning('请选择调用场景')
    return
  }
  const payload = { ...routeDialog.form, aiLevel: null, primaryModelId: null, fallbackModelId: null }
  if (payload.maxTokens === 0) payload.maxTokens = null
  if (payload.temperature === '') payload.temperature = null
  if (payload.id) await updateAiModelRoute(payload.id, payload)
  else await createAiModelRoute(payload)
  ElMessage.success('运行策略已保存')
  routeDialog.visible = false
  await loadRoutes()
}

async function removeRoute(row) {
  await ElMessageBox.confirm(`确定删除【${row.routeName || row.routeType}】运行策略吗？`, '删除确认', { type: 'warning' })
  await deleteAiModelRoute(row.id)
  ElMessage.success('删除成功')
  if (modelRoutes.value.length <= 1 && routePager.current > 1) {
    routePager.current -= 1
  }
  await loadRoutes()
}

function normalizeModelForm(row = {}) {
  return {
    ...emptyModel(),
    ...row,
    sceneCode: row.sceneCode || '',
    aiLevel: null,
    apiBase: row.apiBase || '',
    apiKeyRef: row.apiKeyRef || 'DASHSCOPE_API_KEY',
    defaultFlag: row.defaultFlag || 0,
    status: row.status == null ? 1 : row.status
  }
}

async function openDiagnose() {
  diagnoseDialog.visible = true
  await loadDiagnose()
}

async function loadDiagnose() {
  diagnoseDialog.loading = true
  try {
    diagnoseDialog.records = await diagnoseAiModels() || []
  } finally {
    diagnoseDialog.loading = false
  }
}

async function previewModel(row) {
  const payload = {
    modelType: row?.modelType || 'chat',
    sceneCode: row?.defaultFlag === 1 ? '' : (row?.sceneCode || ''),
    aiLevel: ''
  }
  const result = await previewAiModel(payload)
  const text = [
    `业务场景：${result?.sceneName || sceneText(payload.sceneCode)}`,
    `命中规则：${result?.effectiveRule || '-'}`,
    `模型名称：${result?.modelName || '-'}`,
    `服务商：${result?.provider || '-'}`,
    result?.warning ? `提示：${result.warning}` : ''
  ].filter(Boolean).join('\n')
  ElMessageBox.alert(text, '模型命中预览', { confirmButtonText: '知道了' })
}

function quotaIssueTypeText(value) {
  const map = {
    BALANCE_MISMATCH: '余额不一致',
    LOG_CHAIN_BREAK: '流水链路断裂',
    NEGATIVE_MEMBER_BALANCE: '权益余额为负'
  }
  return map[value] || value || '-'
}

function quotaSceneText(value) {
  const map = {
    ai_solution: '历史生成成果',
    ai_document: 'AI文档',
    ai_bid: 'AI标书',
    register: '注册赠送',
    member_recharge: '充值到账',
    admin_adjust: '管理员调整',
    ai_generate: 'AI生成'
  }
  return map[value] || value || '-'
}

function bizTypeText(value) {
  const map = {
    OUTLINE_GENERATE: '生成目录',
    FULL_GENERATE: '全文生成',
    SECTION_GENERATE: '单章生成',
    SECTION_SHORTEN: '缩写本章',
    WRITING_DIRECTION: '编写方向',
    REGISTER_GIFT: '注册赠送',
    MEMBER_ORDER: '充值订单',
    ADMIN_ADJUST: '管理员调整'
  }
  return map[value] || value || '-'
}

function sceneText(value) {
  if (!value) return '通用'
  return sceneOptions.find((item) => item.value === value)?.label || value
}

function levelText(value) {
  if (!value) return '通用'
  if (value === 'BASIC') return '基础版'
  if (value === 'STANDARD') return '标准版'
  if (value === 'FLAGSHIP') return '旗舰版'
  return value
}

function modelDisplay(provider, modelName) {
  if (!modelName) return '-'
  return provider ? `${provider} / ${modelName}` : modelName
}

function modelTypeText(value) {
  if (value === 'chat') return 'Chat'
  if (value === 'rerank') return 'Rerank'
  return value || '-'
}

function scopeText(row) {
  if (!row) return '-'
  if (row.defaultFlag === 1) return '全局默认兜底'
  if (!row.sceneCode) return '通用模型'
  return sceneText(row.sceneCode)
}

function effectModulesText(row) {
  const type = String(row?.modelType || '').toLowerCase()
  if (type === 'rerank') return '知识库检索排序增强预留'
  if (!row?.sceneCode) return 'AI文档、AI标书、知识库问答通用兜底'
  if (row.sceneCode === 'SOLUTION_AI_REVIEW') return 'AI文档、AI标书审稿链路'
  if (String(row.sceneCode).startsWith('SOLUTION_')) return 'AI文档、AI标书生成链路'
  if (row.sceneCode === 'KNOWLEDGE_RETRIEVAL_SUMMARY') return '知识库问答总结'
  return '通用AI生成'
}

function diagnoseStatusText(status) {
  if (status === 'OK') return '正常'
  if (status === 'FALLBACK') return '配置兜底'
  if (status === 'MISSING') return '缺失'
  return status || '-'
}

function diagnoseStatusType(status) {
  if (status === 'OK') return 'success'
  if (status === 'FALLBACK') return 'warning'
  if (status === 'MISSING') return 'danger'
  return 'info'
}

function normalizeRoleCode(value = '') {
  return String(value).trim().toUpperCase().replace(/^ROLE[_-]?/, '').replace(/[^A-Z0-9]/g, '')
}

function normalizeRoleList(values = []) {
  if (!Array.isArray(values)) return []
  return values.map((item) => {
    if (typeof item === 'string') return normalizeRoleCode(item)
    return normalizeRoleCode(item?.roleCode || item?.code || item?.authority || item?.name || '')
  }).filter(Boolean)
}

function planTypeText(type) {
  const value = String(type || '').toLowerCase()
  if (value.includes('month')) return '包月'
  if (value.includes('year')) return '包年'
  if (value.includes('enterprise')) return '企业版'
  if (value === 'free') return '免费'
  return type || '-'
}

function orderStatusText(status) {
  const value = String(status || '').toLowerCase()
  if (value === 'paid') return '已到账'
  if (value === 'closed') return '已关闭'
  if (value === 'refunded') return '已退款'
  return '待确认'
}

function orderStatusType(status) {
  return String(status || '').toLowerCase() === 'paid' ? 'success' : 'warning'
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString()
}
</script>

<style scoped>
.member-admin-page { height: 100%; overflow: auto; padding: 18px; box-sizing: border-box; }
.admin-head { display: flex; align-items: center; justify-content: space-between; padding: 24px 28px; border: 1px solid #e6edf7; border-radius: 18px; background: linear-gradient(135deg, #fff, #f0f6ff); }
.eyebrow { color: #2563eb; letter-spacing: 8px; font-weight: 900; font-size: 13px; }
h1, h2, p { margin: 0; }
h1 { margin-top: 10px; color: #0f172a; font-size: 28px; }
p { margin-top: 8px; color: #64748b; }
.admin-tabs { margin-top: 14px; padding: 18px; border-radius: 18px; background: #fff; border: 1px solid #e6edf7; }
.toolbar { display: flex; gap: 10px; align-items: center; margin-bottom: 12px; }
.toolbar .el-input { max-width: 280px; }
.toolbar .el-select { width: 150px; }
.page-footer-pager { margin-top: 10px; justify-content: flex-end; }
.model-toolbar .el-select { width: 170px; }
.model-alert { margin-bottom: 12px; }
.model-compact-help { margin-bottom: 10px; }
.model-manage-tabs { padding-top: 2px; }
.model-manage-tabs :deep(.el-tabs__header) { margin-bottom: 12px; }
.model-form { margin-top: 14px; }
.route-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
.route-panel-head-flat { padding: 12px 14px; border: 1px solid #e6edf7; border-radius: 14px; background: #f8fbff; }
.route-panel-head strong { display: block; color: #0f172a; font-size: 15px; margin-bottom: 6px; }
.route-panel-head p { margin: 0; color: #64748b; font-size: 13px; line-height: 1.7; }
.route-toolbar .el-select { width: 180px; }
.switch-line { display: flex; align-items: center; gap: 10px; }
.form-tip { color: #64748b; font-size: 12px; }
.muted { color: #94a3b8; }
.quota-help { display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; margin-left: 6px; border-radius: 999px; background: #e0edff; color: #2563eb; font-size: 12px; cursor: help; }
.plus { color: #16a34a; font-weight: 800; }
.minus { color: #ef4444; font-weight: 800; }
:deep(.ui-table .el-table__header-wrapper th .cell) { white-space: nowrap; }
.quota-audit-box { min-height: 260px; }
.audit-summary-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; margin: 14px 0; }
.audit-summary-grid > div { padding: 12px; border: 1px solid #e5e7eb; border-radius: 12px; background: #f8fafc; }
.audit-summary-grid span { display: block; color: #64748b; font-size: 12px; }
.audit-summary-grid strong { display: block; margin-top: 6px; color: #0f172a; font-size: 18px; }
.audit-section-title { margin: 14px 0 8px; font-weight: 700; color: #1e293b; }

.quota-audit-guide { margin-bottom: 12px; padding: 14px 16px; border: 1px solid #dbeafe; border-radius: 14px; background: linear-gradient(135deg, #f8fbff, #ffffff); color: #334155; }
.quota-audit-guide strong { display: block; color: #0f172a; font-size: 15px; margin-bottom: 6px; }
.quota-audit-guide p { margin: 0; color: #64748b; line-height: 1.7; }
.quota-audit-guide ul { margin: 10px 0 0; padding-left: 18px; color: #475569; line-height: 1.8; }
.audit-ok-tip { margin: 10px 0 2px; padding: 10px 12px; border-radius: 10px; background: #f0fdf4; color: #166534; font-size: 13px; line-height: 1.7; }


.usage-summary-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; margin: 12px 0; }
.usage-summary-grid > div { padding: 14px; border: 1px solid #e5e7eb; border-radius: 14px; background: #f8fafc; }
.usage-summary-grid span { display: block; color: #64748b; font-size: 12px; }
.usage-summary-grid strong { display: block; margin-top: 8px; color: #0f172a; font-size: 20px; }
.usage-panel-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; }
.usage-panel { padding: 14px; border: 1px solid #e5e7eb; border-radius: 14px; background: #fff; }
.panel-title { margin-bottom: 10px; color: #0f172a; font-weight: 800; }
.stats-toolbar .el-date-editor { width: 280px; }

@media (max-width: 1280px) {
  .usage-summary-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .usage-panel-grid { grid-template-columns: 1fr; }
}
</style>


