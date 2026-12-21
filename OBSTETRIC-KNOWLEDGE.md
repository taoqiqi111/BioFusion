# Pregnancy 专业知识迁入说明 v0.9.0
## 来源
- [Pregnancy v3.6.9 指定提交](https://github.com/taoqiqi111/Pregnancy/commit/9633621a2f7b831ca6ee756285283bf2575f75e4)
- obstetrics.js：胎儿生物测量、羊水容量与周转、胎盘重量/厚度/血流、母体血流动力学及宫高参考。
- human-bio.js：母体持续因素、情绪、休息、营养、健康、支持及胎动/感知/想法。
- judge-api.js：产检测量与角色归属、母胎描述必填的设计思路。
## 实现
原版参考曲线选择性保留于 extension/obstetric-curves.mjs，全部视为未经独立验证的剧情模拟模型。extension/obstetric-knowledge.mjs 仅构建只读显示组与描述指南；在已知孕期使用原有 pregnantDays，不将有效发育天数或受精日自动转换为临床孕龄。单胎曲线仅在已知一个胎儿且无其他胎儿时展示；不将单胎参考乘以胎数。孕期实际检查使用描述字段保存，由现有健康引擎处理。未知值保持未知，不作临床诊断。产后及分娩仅加入观察记录规范，不生成确定产程或恢复值。
## 外部医学依据的边界
- [ISUOG 胎儿生物测量与生长指南](https://obgyn.onlinelibrary.wiley.com/doi/full/10.1002/uog.20272)：实际超声测量、孕龄、估重与参考标准需分别记录。不是对原版曲线精确性的背书。
- [SMFM 羊水过多咨询指南](https://publications.smfm.org/publications/263-society-for-maternal-fetal-medicine-consult-series-46/)：超声深度指标与羊水容量不同，临床评估需考虑妊娠情况。此版本不输出诊断阈值。
- [Merck 孕期生理](https://www.merckmanuals.com/professional/gynecology-and-obstetrics/approach-to-the-pregnant-woman-and-prenatal-care/physiology-of-pregnancy)：支持母体血容量和心输出量变化的一般知识，不证明原版拟合数值。
- [NHS 孕周指南](https://www.nhs.uk/best-start-in-life/pregnancy/week-by-week-guide-to-pregnancy/)：阶段性发育参考。
不移植第三个推演状态机、临床处置建议、药物剂量、独立骰池、图片或3D资源；不将模型数值写入实际检查字段。仅供虚构创作，不用于医疗判断。
