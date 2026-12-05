import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { minimatch } from 'minimatch'

const ROLE_TAG = /@riviere-role\s+(\S+)/g
const ROLE_JUSTIFICATION_TAG = /@riviere-role-justification\s+([^\r\n*]+)/g
const DOMAIN_CONSUMER_ROLES = [
  'aggregate',
  'aggregate-entity',
  'domain-service',
  'domain-facade',
  'value-object',
]
const DECORATOR_CONTEXT_TYPES = new Set([
  'ClassAccessorDecoratorContext',
  'ClassDecoratorContext',
  'ClassFieldDecoratorContext',
  'ClassGetterDecoratorContext',
  'ClassMethodDecoratorContext',
  'ClassSetterDecoratorContext',
])

function readIndexedAccessTypeQueryName(typeNode) {
  if (typeNode.type !== 'TSIndexedAccessType' || typeNode.indexType.type !== 'TSNumberKeyword') {
    return null
  }
  const objectType = typeNode.objectType.type === 'TSParenthesizedType'
    ? typeNode.objectType.typeAnnotation
    : typeNode.objectType
  if (objectType.type !== 'TSTypeQuery' || objectType.exprName.type !== 'Identifier') {
    return null
  }
  return objectType.exprName.name
}

function parseAllRoleNames(text) {
  return [...text.matchAll(ROLE_TAG)].map((match) => match[1])
}

function parseSingleRoleName(text, errorContext) {
  const roleNames = parseAllRoleNames(text)
  if (roleNames.length === 0) {
    return null
  }
  if (roleNames.length > 1) {
    throw new Error(
      `Expected exactly 1 @riviere-role annotation ${errorContext}. Got ${roleNames.length}: [${roleNames.join(', ')}]`,
    )
  }
  return roleNames[0]
}

function referenceForUnknownRole(options) {
  return `STOP. Before changing any code read: ${options.roleDefinitionsDir}/ — each <role-name>.md file describes the role's purpose and patterns. Read EVERY candidate role before picking one. See ${options.configDisplayPath}.`
}

function referenceForKnownRole(options, roleName) {
  return `STOP. Before changing any code read: ${options.roleDefinitionsDir}/${roleName}.md. Follow the guidelines in this file to choose a valid pattern. DO NOT try to force the existing code into any pattern that will fit. Follow the guidelines or ask for help if unsure. See ${options.configDisplayPath}.`
}

export default {
  meta: { name: 'riviere-role-enforcement' },
  rules: {
    'enforce-roles': {
      meta: { schema: [{ type: 'object' }] },
      create(context) {
        const [options] = context.options
        const roleMap = new Map(options.roles.map((role) => [role.name, role]))
        const locationHierarchy = options.locationHierarchy ?? []
        const sourceCode = context.sourceCode
        const fileCache = new Map()
        const importCache = new Map()
        const relativeFilePath = normalizePath(
          readRelativeFilePath(context.filename, options.configDir),
        )
        const filename = path.resolve(options.configDir, relativeFilePath)

        if (!/\.tsx?$/.test(filename)) {
          return {}
        }

        const isTestFile = /\.(spec|test)\.tsx?$/.test(filename)
        const fileRoles = []
        const roleDeclarations = []

        const sourceLocationChain = resolveLocationChain(relativeFilePath, locationHierarchy)

        return {
          Program(node) {
            validateConfiguredSubLocations(node, sourceLocationChain, relativeFilePath)
          },
          FunctionDeclaration(node) {
            validateDeclaration(node, 'function')
          },
          ClassDeclaration(node) {
            validateDeclaration(node, 'class')
          },
          TSInterfaceDeclaration(node) {
            validateDeclaration(node, 'interface')
          },
          TSTypeAliasDeclaration(node) {
            validateDeclaration(node, 'type-alias')
          },
          VariableDeclaration(node) {
            validateVariableDeclaration(node)
          },
          TSIndexedAccessType(node) {
            validateForbiddenIndexedAccessType(node)
          },
          ImportDeclaration(node) {
            if (isTestFile) {
              return
            }
            validateHierarchyImport(node, sourceLocationChain)
          },
          ExportNamedDeclaration(node) {
            if (!isTestFile && node.source !== null) {
              validateHierarchyImport(node, sourceLocationChain)
            }
          },
          ExportAllDeclaration(node) {
            if (!isTestFile) {
              validateHierarchyImport(node, sourceLocationChain)
            }
          },
          ImportExpression(node) {
            if (!isTestFile) {
              validateDependencyExpression(node, node.source, sourceLocationChain)
            }
          },
          TSImportType(node) {
            if (!isTestFile) {
              validateDependencyExpression(node, node.source, sourceLocationChain)
            }
          },
          CallExpression(node) {
            if (
              !isTestFile &&
              node.callee.type === 'Identifier' &&
              node.callee.name === 'require'
            ) {
              validateDependencyExpression(node, node.arguments[0], sourceLocationChain)
            }
          },
          'Program:exit'() {
          if (isTestFile) {
            return
          }
          validateForbiddenDependencies()
          validateAllowedDependencyRoles()
          validateAllowedDependentRoles()
          validateAllowedCollaboratorRoles()
          validateForbiddenInlineDependencyImplementations()
          validateRequiredRoleDependencies()
          validateForbiddenImportedFunctionCalls()
            validateForbiddenMethodCalls()
          validateForbiddenSameFileRoleCalls()
          },
        }

        function validateForbiddenIndexedAccessType(node) {
          const objectRole = readIndexedAccessObjectRole(node.objectType)
          if (objectRole === null || roleMap.get(objectRole)?.forbiddenIndexedAccessType !== true) {
            return
          }
          report(
            node,
            `Role '${objectRole}' forbids indexed access types. Define and use an explicit named public type or value object instead. ${referenceForKnownRole(options, objectRole)}`,
          )
        }

        function readIndexedAccessObjectRole(objectType) {
          const objectName = readIndexedAccessObjectName(objectType)
          if (objectName === null) {
            return null
          }
          const localDeclaration = roleDeclarations.find(
            (declaration) => readDeclarationName(declaration.node) === objectName,
          )
          if (localDeclaration !== undefined) {
            return localDeclaration.roleName
          }
          const importedReference = readImportedReference(objectName, filename)
          if (importedReference !== null) {
            return readExportedRole(importedReference.filePath, importedReference.exportedName)
          }
          return readExportedRole(filename, objectName)
        }

        function readIndexedAccessObjectName(objectType) {
          if (objectType.type === 'TSTypeReference' && objectType.typeName.type === 'Identifier') {
            return objectType.typeName.name
          }
          if (objectType.type !== 'TSTypeQuery') {
            return null
          }
          if (objectType.exprName.type === 'Identifier') {
            return objectType.exprName.name
          }
          if (objectType.exprName.type === 'TSQualifiedName') {
            let root = objectType.exprName
            while (root.left.type === 'TSQualifiedName') {
              root = root.left
            }
            return root.left.type === 'Identifier' ? root.left.name : null
          }
          return null
        }

        function validateVariableDeclaration(node) {
          if (!isTopLevelExported(node)) {
            return
          }
          if (node.declarations.length !== 1 || node.declarations[0]?.id.type !== 'Identifier') {
            report(node, 'An exported variable declaration must declare exactly one named variable.')
            return
          }
          validateDeclaration(node, 'variable')
        }

        function validateConfiguredSubLocations(node, locationChain, filePath) {
          if (locationHierarchy.length === 0 || locationChain.length === 0) {
            return
          }
          const deepest = locationChain.at(-1)
          if (deepest.location.allowAnySubLocations) {
            return
          }
          const fileDirectory = normalizePath(path.dirname(filePath))
          const remainder = relativeSegments(fileDirectory, deepest.concretePath)
          if (remainder.length > 0) {
            report(
              node,
              `Unconfigured sub-location '${remainder[0]}' inside location '${deepest.location.name}'.`,
            )
          }
        }

        function validateHierarchyImport(node, sourceChain) {
          if (locationHierarchy.length === 0 || sourceChain.length === 0) {
            return
          }
          const importSource = node.source.value
          if (typeof importSource !== 'string') {
            return
          }

          const resolvedImport = resolveImportFile(
            filename,
            importSource,
            options.configDir,
            options.importAliases,
          )
          if (resolvedImport === null || !isInsideDirectory(resolvedImport, options.configDir)) {
            return
          }

          for (const targetFile of resolveImportedFiles(node, resolvedImport)) {
            const targetRelative = normalizePath(readRelativeFilePath(targetFile, options.configDir))
            if (matchesAnyPattern(targetRelative, options.ignorePatterns ?? [])) {
              report(node, `Production code cannot import ignored file '${targetRelative}'.`)
              return
            }
            const targetChain = resolveLocationChain(targetRelative, locationHierarchy)
            if (targetChain.length === 0) {
              continue
            }

            if (
              validateSourceLocationRules(node, sourceChain, targetChain, targetRelative, targetFile)
            ) {
              return
            }
            validateTargetLocationRules(node, targetChain)
          }
        }

        function validateDependencyExpression(node, source, sourceChain) {
          const importSource = readStringLiteralValue(source)
          if (importSource === null) {
            report(node, 'Dependency target must be a string literal so its location can be checked.')
            return
          }
          validateHierarchyImport(
            {
              ...node,
              source: { value: importSource },
              specifiers: [],
            },
            sourceChain,
          )
        }

        function resolveImportedFiles(node, resolvedImport) {
          const files = []
          for (const specifier of node.specifiers ?? []) {
            if (specifier.type !== 'ImportSpecifier' && specifier.type !== 'ExportSpecifier') {
              continue
            }
            const imported =
              specifier.type === 'ImportSpecifier' ? specifier.imported : specifier.local
            const importedName =
              imported.type === 'Identifier' ? imported.name : imported.value
            const exportedFile = resolveExportedFile(resolvedImport, importedName)
            if (exportedFile !== null) {
              files.push(exportedFile)
            }
          }
          return files.length > 0 ? [...new Set(files)] : [resolvedImport]
        }

        function validateSourceLocationRules(node, sourceChain, targetChain, targetRelative, resolvedImport) {
          return rejectsLocationImport(
            node,
            sourceChain,
            targetChain,
            targetRelative,
            resolvedImport,
          )
        }

        function rejectsLocationImport(node, sourceChain, targetChain, targetRelative, resolvedImport) {
          const effectiveRules = effectiveImportRules(sourceChain)
          if (
            effectiveRules === null ||
            isWithinPath(targetRelative, effectiveRules.restrictedLocation.concretePath)
          ) {
            return false
          }
          const permitted = effectiveRules.allowedImports.some(({ rule, source: ruleSource }) =>
            locationRuleAllows(rule, ruleSource, targetChain, node, resolvedImport),
          )
          if (permitted) {
            return false
          }
          const source = effectiveRules.restrictedLocation
          const targetName = targetChain.at(-1).location.name
          report(node, `Location '${source.location.name}' cannot import location '${targetName}'.`)
          return true
        }

        function validateTargetLocationRules(node, targetChain) {
          for (const target of targetChain) {
            if (target.location.importRules?.importableFrom !== 'withinParentLocation') {
              continue
            }
            const parentLocation = locationById(locationHierarchy, target.location.parentId)
            const targetParent = targetChain.find(
              (candidate) => candidate.location.pathTemplate === parentLocation?.pathTemplate,
            )
            if (targetParent !== undefined && !isWithinPath(relativeFilePath, targetParent.concretePath)) {
              report(node, `Location '${target.location.name}' can only be imported from within its parent location.`)
              return
            }
          }
        }

        function effectiveImportRules(sourceChain) {
          let effectiveRules = null
          for (const source of sourceChain) {
            const importRules = source.location.importRules
            if (importRules === undefined) {
              continue
            }
            const inheritedImports =
              importRules.inheritParentImportRules === false
                ? []
                : effectiveRules?.allowedImports ?? []
            effectiveRules = {
              allowedImports: [
                ...inheritedImports,
                ...expandAllowedImports(importRules.allow).map((rule) => ({ rule, source })),
              ],
              restrictedLocation: source,
            }
          }
          return effectiveRules
        }

        function locationRuleAllows(rule, source, targetChain, node, resolvedImport) {
          const candidates = targetChain.filter((target) =>
            locationRuleMatches(rule, source, target, locationHierarchy),
          )
          if (candidates.length === 0) {
            return false
          }
          if (!Array.isArray(rule.roles)) {
            return true
          }
          const importedRoles = readImportedRoles(node, resolvedImport)
          return importedRoles.length > 0 && importedRoles.every((role) => rule.roles.includes(role))
        }

        function readImportedRoles(node, resolvedImport) {
          const roles = (node.specifiers ?? []).flatMap((specifier) =>
            readSpecifierRoles(specifier, resolvedImport),
          )
          return [...new Set(roles.length === 0 ? readAllExportedRoles(resolvedImport) : roles)]
        }

        function readSpecifierRoles(specifier, resolvedImport) {
          if (specifier.type === 'ImportNamespaceSpecifier') {
            return readAllExportedRoles(resolvedImport)
          }
          if (specifier.type === 'ImportSpecifier') {
            return readNamedExportRole(resolvedImport, specifier.imported)
          }
          if (specifier.type === 'ExportSpecifier') {
            return readNamedExportRole(resolvedImport, specifier.local)
          }
          return []
        }

        function readNamedExportRole(resolvedImport, imported) {
          if (imported === null || imported === undefined) {
            return []
          }
          const importedName = imported.type === 'Identifier' ? imported.name : imported.value
          const importedRole = readExportedRole(resolvedImport, importedName)
          return importedRole === null ? [] : [importedRole]
        }

        function validateDeclaration(node, target) {
          if (isTestFile) {
            return
          }
          if (sourceLocationChain.some(({ location }) => location.roleEnforcement === false)) {
            return
          }
          if (!isTopLevelExported(node)) {
            return
          }

          const name = readDeclarationName(node)
          if (name === null) {
            return
          }

          const annotationNode = readAnnotationNode(node)
          const roleNames = readRoleNames(sourceCode, annotationNode)
          if (roleNames.length === 0) {
            report(
              node,
              `Missing @riviere-role annotation for '${name}'. ${referenceForUnknownRole(options)}`,
            )
            return
          }

          if (roleNames.length > 1) {
            report(
              node,
              `Multiple @riviere-role annotations found for '${name}'. ${referenceForUnknownRole(options)}`,
            )
            return
          }

          const [roleName] = roleNames
          const role = roleMap.get(roleName)
          if (role === undefined) {
            report(
              node,
              `Unknown role '${roleName}' on '${name}'. ${referenceForUnknownRole(options)}`,
            )
            return
          }

          if (!role.targets.includes(target)) {
            report(
              node,
              `Role '${roleName}' does not allow target '${target}'. ${referenceForKnownRole(options, roleName)}`,
            )
            return
          }

          if (!isRoleAllowedInFile(roleName, relativeFilePath)) {
            report(
              node,
              `${roleName} cannot live in ${relativeFilePath}. ${referenceForKnownRole(options, roleName)}`,
            )
            return
          }

          if (!matchesName(name, role)) {
            report(
              node,
              `Role '${roleName}' does not allow name '${name}'. ${referenceForKnownRole(options, roleName)}`,
            )
            return
          }

          validateForbiddenSupertypes(node, role, name)

          const approvedResult = matchesApprovedInstances(name, role)
          if (approvedResult.checked && !approvedResult.passed) {
            report(node, approvedResult.reason)
            return
          }

          fileRoles.push(roleName)
          roleDeclarations.push({
            node,
            roleName,
          })

          validateRoleJustification(node, role, name, annotationNode)
          validateImplementerRole(node, role, name)
          validateDomainConsumer(node, role, name)
          validateRoleContract(node, target, role, name)
        }

        function validateImplementerRole(node, role, name) {
          if (typeof role.requiresImplementerRole !== 'string') {
            return
          }
          const implementers = readWorkspaceImplementers(options).get(role.requiresImplementerRole)
          if (implementers !== undefined && implementers.has(`${normalizePath(filename)}::${name}`)) {
            return
          }
          report(
            node,
            `Role '${role.name}' must be implemented by at least one '${role.requiresImplementerRole}' declaration. No '${role.requiresImplementerRole}' references '${name}'. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function validateDomainConsumer(node, role, name) {
          if (role.requiresDomainConsumer !== true) {
            return
          }
          const declarationKey = `${normalizePath(filename)}::${name}`
          const implementers = readWorkspaceImplementers(options)
          const hasDomainConsumer = DOMAIN_CONSUMER_ROLES.some(
            (consumerRole) => implementers.get(consumerRole)?.has(declarationKey) === true,
          )
          if (hasDomainConsumer) {
            return
          }
          report(
            node,
            `Role '${role.name}' must be referenced by at least one domain declaration (${DOMAIN_CONSUMER_ROLES.join(', ')}). No domain declaration references '${name}'. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function validateRoleJustification(node, role, name, annotationNode) {
          if (typeof role.requiresJustification !== 'string') {
            return
          }
          const justifications = sourceCode.getCommentsBefore(annotationNode)
            .flatMap((comment) => [...comment.value.matchAll(ROLE_JUSTIFICATION_TAG)])
            .map((match) => match[1]?.trim())
            .filter((justification) => justification !== undefined && justification !== '')
          if (justifications.length === 1) {
            return
          }
          report(
            node,
            `Role '${role.name}' requires one non-empty @riviere-role-justification on '${name}'. ${role.requiresJustification}`,
          )
        }

        function validateRoleContract(node, target, role, name) {
          if (target === 'function') {
            validateFunctionContract(node, role, name)
          } else if (target === 'class') {
            validateClassContract(node, role, name)
          } else if (target === 'variable') {
            validateVariableContract(node, role, name)
          } else if (target === 'interface') {
            validateInterfaceContract(node, role, name)
          } else if (target === 'type-alias') {
            validateTypeAliasContract(node, role, name)
          }
        }

        function validateForbiddenSupertypes(node, role, name) {
          if (role.forbiddenSupertypes === undefined || role.forbiddenSupertypes === false) {
            return
          }

          if (role.forbiddenSupertypes === true) {
            if (hasTypeAliasIntersection(node)) {
              report(
                node,
                `Role '${role.name}' forbids supertypes on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
              return
            }
          }

          if (role.forbiddenSupertypes === true) {
            if (hasAnyDeclaredSupertypes(node)) {
              report(
                node,
                `Role '${role.name}' forbids supertypes on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
            }
            return
          }

          const declarationSupertypes = readDeclaredSupertypes(node)

          for (const supertype of declarationSupertypes) {
            if (role.forbiddenSupertypes.includes(supertype)) {
              report(
                node,
                `Role '${role.name}' forbids supertype '${supertype}' on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
            }
          }
        }

        function hasAnyDeclaredSupertypes(node) {
          if (node.type === 'ClassDeclaration') {
            return node.superClass !== null || (node.implements ?? []).length > 0
          }
          if (node.type === 'TSInterfaceDeclaration') {
            return (node.extends ?? []).length > 0
          }
          if (node.type === 'TSTypeAliasDeclaration') {
            return containsIntersectionType(node.typeAnnotation)
          }
          return false
        }

        function readDeclaredSupertypes(node) {
          if (node.type === 'ClassDeclaration') {
            return readClassSupertypes(node)
          }
          if (node.type === 'TSInterfaceDeclaration') {
            return readInterfaceSupertypes(node)
          }
          if (node.type === 'TSTypeAliasDeclaration') {
            return readIntersectionTypeReferences(node.typeAnnotation)
          }
          return []
        }

        function readClassSupertypes(node) {
          const supertypes = []
          const superClassName = readNamedTypeReference(node.superClass)
          if (superClassName !== null) {
            supertypes.push(superClassName)
          }
          for (const implementedType of node.implements ?? []) {
            const implementedName = readNamedTypeReference(implementedType.expression)
            if (implementedName !== null) {
              supertypes.push(implementedName)
            }
          }
          return supertypes
        }

        function readInterfaceSupertypes(node) {
          const supertypes = []
          for (const extendedType of node.extends ?? []) {
            const extendedName = readNamedTypeReference(extendedType.expression)
            if (extendedName !== null) {
              supertypes.push(extendedName)
            }
          }
          return supertypes
        }

        function readIntersectionTypeReferences(typeNode) {
          if (typeNode.type === 'TSIntersectionType') {
            return typeNode.types.flatMap((member) => {
              if (member.type === 'TSTypeReference' && member.typeName?.type === 'Identifier') {
                return [member.typeName.name]
              }
              return []
            })
          }
          if (typeNode.type === 'TSUnionType') {
            return typeNode.types.flatMap(readIntersectionTypeReferences)
          }
          return []
        }

        function readNamedTypeReference(node) {
          if (node?.type === 'Identifier') {
            return node.name
          }

          return null
        }

        function hasTypeAliasIntersection(node) {
          if (node.type !== 'TSTypeAliasDeclaration') {
            return false
          }
          return containsIntersectionType(node.typeAnnotation)
        }

        function containsIntersectionType(astNode) {
          if (!astNode || typeof astNode.type !== 'string') {
            return false
          }
          if (astNode.type === 'TSIntersectionType') {
            return true
          }
          for (const [key, value] of Object.entries(astNode)) {
            if (key === 'parent') continue
            if (Array.isArray(value)) {
              if (value.some((child) => containsIntersectionType(child))) {
                return true
              }
            } else if (value && typeof value === 'object' && typeof value.type === 'string') {
              if (containsIntersectionType(value)) {
                return true
              }
            }
          }
          return false
        }

        function isRoleAllowedInFile(roleName, filePath) {
          const location = resolveLocationChain(filePath, locationHierarchy).at(-1)
          return location?.location.allowedRoles.includes(roleName) === true
        }

        function validateForbiddenDependencies() {
          if (fileRoles.length === 0) {
            return
          }

          for (const statement of readAllImportStatements()) {
            reportForbiddenImports(statement)
          }
        }

        function validateAllowedDependencyRoles() {
          if (fileRoles.length === 0) {
            return
          }

          for (const statement of readAllImportStatements()) {
            reportDisallowedDependencyRoles(statement)
          }
        }

        function validateAllowedDependentRoles() {
          for (const statement of readAllImportStatements()) {
            reportDisallowedDependentRoles(statement)
          }
        }

        function validateAllowedCollaboratorRoles() {
          for (const statement of sourceCode.ast.body) {
            const declaration = statement.type === 'ExportNamedDeclaration'
              ? statement.declaration
              : statement
            if (declaration?.type === 'TSInterfaceDeclaration') {
              validateInterfaceCollaboratorRoles(declaration, readRoleNames(sourceCode, statement))
            }
          }
        }

        function validateInterfaceCollaboratorRoles(statement, roleNames) {
          for (const roleName of roleNames) {
            const allowedRoles = roleMap.get(roleName)?.allowedCollaboratorRoles
            if (Array.isArray(allowedRoles)) validateCollaboratorRoles(statement, roleName, allowedRoles)
          }
        }

        function validateCollaboratorRoles(statement, roleName, allowedRoles) {
          for (const member of statement.body.body) {
            if (member.type === 'TSPropertySignature' && member.typeAnnotation !== undefined) {
              validateCollaboratorRole(member, roleName, allowedRoles)
            }
          }
        }

        function validateCollaboratorRole(member, roleName, allowedRoles) {
          if (!isCollaboratorType(member.typeAnnotation.typeAnnotation)) return
          const collaboratorRole = readCollaboratorRole(member.typeAnnotation)
          if (collaboratorRole !== null && allowedRoles.includes(collaboratorRole)) return
          const memberName = readMemberName(member.key) ?? 'unknown'
          const actualRole = collaboratorRole === null ? 'unclassified' : collaboratorRole
          report(
            member,
            `Role '${roleName}' does not allow collaborator '${memberName}' with role '${actualRole}'. Allowed collaborator roles: [${allowedRoles.join(', ')}]. ${referenceForKnownRole(options, roleName)}`,
          )
        }

        function isCollaboratorType(typeNode) {
          if (typeNode.type === 'TSTypeQuery' || typeNode.type === 'TSFunctionType') return true
          if (typeNode.type !== 'TSTypeReference' || typeNode.typeName.type !== 'Identifier') return false
          return !['Array', 'ReadonlyArray', 'Record'].includes(typeNode.typeName.name)
        }

        function readCollaboratorRole(typeAnnotation) {
          const typeNode = typeAnnotation.typeAnnotation
          if (typeNode.type === 'TSTypeQuery' && typeNode.exprName.type === 'Identifier') {
            const importedReference = readImportedReference(typeNode.exprName.name, filename)
            return importedReference === null
              ? readExportedRole(filename, typeNode.exprName.name)
              : readExportedRole(importedReference.filePath, importedReference.exportedName)
          }
          if (typeNode.type !== 'TSTypeReference' || typeNode.typeName.type !== 'Identifier') {
            return null
          }
          const typeArguments = typeNode.typeArguments?.params ?? typeNode.typeParameters?.params
          if (typeNode.typeName.name === 'Pick' && Array.isArray(typeArguments) && typeArguments.length > 0) {
            return readCollaboratorRole({ type: 'TSTypeAnnotation', typeAnnotation: typeArguments[0] })
          }
          const importedReference = readImportedReference(typeNode.typeName.name, filename)
          return importedReference === null
            ? readExportedRole(filename, typeNode.typeName.name)
            : readExportedRole(importedReference.filePath, importedReference.exportedName)
        }

        function reportDisallowedDependencyRoles(statement) {
          const importSource = typeof statement.source.value === 'string' ? statement.source.value : null
          if (importSource === null) {
            return
          }

          const resolvedFile = resolveImportFile(filename, importSource, options.configDir, options.importAliases)
          if (resolvedFile === null) {
            return
          }

          for (const binding of readImportedRoleBindings(statement, resolvedFile)) {
            const referencingRoles = readReferencingRoles(binding.localName)
            for (const importedRole of binding.roles) {
              const restrictedByRoles = referencingRoles.filter((roleName) => {
                const role = roleMap.get(roleName)
                if (role === undefined || !Array.isArray(role.allowedDependencyRoles)) {
                  return false
                }
                return !role.allowedDependencyRoles.includes(importedRole)
              })
              if (restrictedByRoles.length === 0) {
                continue
              }
              report(
                statement,
                `Dependency '${importedRole}' is not allowed for role(s) ${restrictedByRoles.join(', ')}. Allowed roles: [${roleMap.get(restrictedByRoles[0])?.allowedDependencyRoles?.join(', ')}]. ${referenceForKnownRole(options, restrictedByRoles[0])}`,
              )
            }
          }
        }

        function reportDisallowedDependentRoles(statement) {
          const importSource = typeof statement.source.value === 'string' ? statement.source.value : null
          if (importSource === null) {
            return
          }

          const resolvedFile = resolveImportFile(filename, importSource, options.configDir, options.importAliases)
          if (resolvedFile === null) {
            return
          }

          for (const binding of readImportedRoleBindings(statement, resolvedFile)) {
            const referencingRoles = readReferencingRoles(binding.localName)
            for (const importedRole of binding.roles) {
              const allowedDependentRoles = roleMap.get(importedRole)?.allowedDependentRoles
              if (!Array.isArray(allowedDependentRoles)) {
                continue
              }
              const disallowedRoles = referencingRoles.filter(
                (roleName) => !allowedDependentRoles.includes(roleName),
              )
              if (disallowedRoles.length === 0) {
                continue
              }
              report(
                statement,
                `Role '${importedRole}' only allows dependent roles [${allowedDependentRoles.join(', ')}] but is referenced by role(s) ${disallowedRoles.join(', ')}. ${referenceForKnownRole(options, importedRole)}`,
              )
            }
          }
        }

        function readAllImportStatements() {
          return sourceCode.ast.body.filter(
            (statement) =>
              statement.type === 'ImportDeclaration' &&
              typeof statement.source.value === 'string',
          )
        }

        function validateForbiddenMethodCalls() {
          const forbiddenMethodCallRoles = collectForbiddenMethodCallRoles(fileRoles, roleMap)
          if (forbiddenMethodCallRoles.size === 0) {
            return
          }

          const restrictedBindings = new Map()
          for (const statement of readRelativeImportStatements()) {
            const resolvedFile = resolveTypeFile(filename, statement.source.value)
            if (resolvedFile === null) {
              continue
            }
            const importedRoles = readAllExportedRoles(resolvedFile)
            const matchedRole = importedRoles.find((r) => forbiddenMethodCallRoles.has(r))
            if (matchedRole === undefined) {
              continue
            }
            for (const specifier of statement.specifiers ?? []) {
              if (specifier.type === 'ImportSpecifier' || specifier.type === 'ImportDefaultSpecifier') {
                restrictedBindings.set(specifier.local.name, matchedRole)
              }
            }
          }

          if (restrictedBindings.size === 0) {
            return
          }

          const nonImportBody = sourceCode.ast.body.filter(
            (n) => n.type !== 'ImportDeclaration',
          )
          for (const node of nonImportBody) {
            walkForNonConstructionUsages(node, restrictedBindings, false)
          }
        }

        function validateForbiddenImportedFunctionCalls() {
          if (!fileRoles.some((roleName) => roleMap.get(roleName)?.forbiddenImportedFunctionCalls)) {
            return
          }

          const importedFunctionBindings = new Set()
          for (const statement of sourceCode.ast.body) {
            if (statement.type !== 'ImportDeclaration' || statement.importKind === 'type') {
              continue
            }
            for (const specifier of statement.specifiers ?? []) {
              if (
                specifier.type === 'ImportSpecifier' &&
                specifier.importKind !== 'type'
              ) {
                importedFunctionBindings.add(specifier.local.name)
              }
            }
          }

          if (importedFunctionBindings.size === 0) {
            return
          }

          const nonImportBody = sourceCode.ast.body.filter(
            (node) => node.type !== 'ImportDeclaration',
          )
          for (const node of nonImportBody) {
            walkForImportedFunctionCalls(node, importedFunctionBindings)
          }
        }

        function validateForbiddenSameFileRoleCalls() {
          walkForForbiddenSameFileRoleCalls(sourceCode.ast)
        }

        function walkForForbiddenSameFileRoleCalls(node) {
          if (node === null || node === undefined || typeof node !== 'object') {
            return
          }
          if (node.type === 'CallExpression' && node.callee.type === 'Identifier') {
            const target = roleDeclarations.find(
              (declaration) =>
                declaration.roleName !== undefined &&
                readDeclarationName(declaration.node) === node.callee.name,
            )
            const source = roleDeclarations.find(
              (declaration) => declaration.node !== target?.node && isNodeInside(node, declaration.node),
            )
            if (
              target !== undefined &&
              source !== undefined &&
              roleMap.get(source.roleName)?.forbiddenDependencies?.includes(target.roleName)
            ) {
              report(
                node,
                `Role '${source.roleName}' cannot call same-file role '${target.roleName}' declaration '${node.callee.name}'. ${referenceForKnownRole(options, source.roleName)}`,
              )
            }
          }
          for (const key of Object.keys(node)) {
            if (key === 'parent') continue
            const child = node[key]
            if (Array.isArray(child)) {
              for (const item of child) walkForForbiddenSameFileRoleCalls(item)
            } else if (isAstNode(child)) {
              walkForForbiddenSameFileRoleCalls(child)
            }
          }
        }

        function validateForbiddenInlineDependencyImplementations() {
          const dependencyRoles = new Set(
            [...roleMap.values()]
              .filter((role) => role.forbiddenInlineFunctionImplementations === true)
              .map((role) => role.name),
          )
          if (dependencyRoles.size === 0) {
            return
          }

          walkForInlineDependencyImplementations(sourceCode.ast, dependencyRoles)
        }

        function validateRequiredRoleDependencies() {
          const dependencyRoles = new Set(
            [...roleMap.values()]
              .filter((role) => role.requiresRoleDependencies === true)
              .map((role) => role.name),
          )
          if (dependencyRoles.size === 0) {
            return
          }

          walkForRequiredRoleDependencies(sourceCode.ast, dependencyRoles)
        }

        function walkForRequiredRoleDependencies(node, dependencyRoles) {
          if (node === null || node === undefined || typeof node !== 'object') {
            return
          }

          if (reportsNonRoleDependency(node, dependencyRoles)) {
            return
          }

          for (const key of Object.keys(node)) {
            if (key === 'parent') {
              continue
            }
            const child = node[key]
            if (Array.isArray(child)) {
              for (const item of child) {
                walkForRequiredRoleDependencies(item, dependencyRoles)
              }
            } else if (isAstNode(child)) {
              walkForRequiredRoleDependencies(child, dependencyRoles)
            }
          }
        }

        function reportsNonRoleDependency(node, dependencyRoles) {
          if (node.type !== 'CallExpression') {
            return false
          }
          const dependencyRole = readDependencyRoleForCallee(node.callee, dependencyRoles, new Set())
          const dependencyArgument = node.arguments[0]
          if (
            dependencyRole === undefined ||
            dependencyArgument?.type !== 'ObjectExpression' ||
            hasInlineFunctionImplementation(dependencyArgument)
          ) {
            return false
          }

          const invalidValues = dependencyArgument.properties.filter(
            (property) => !isValidDependencyProperty(property, node.callee, new Set()),
          )
          if (invalidValues.length === 0) {
            return false
          }

          for (const invalidValue of invalidValues) {
            report(
              invalidValue.type === 'Property' || invalidValue.type === 'SpreadElement'
                ? invalidValue.value ?? invalidValue.argument
                : invalidValue,
              `Role '${dependencyRole}' requires each collaborator to be an imported, exported declaration with a Rivière role. Move the implementation into the appropriate role and import it here. ${referenceForKnownRole(options, dependencyRole)}`,
            )
          }
          return true
        }

        function readDependencyRoleForCallee(callee, dependencyRoles, visitedNames) {
          if (callee.type === 'Identifier') {
            const directRole = readDependencyRole(callee.name, dependencyRoles)
            if (directRole !== undefined || visitedNames.has(callee.name)) {
              return directRole
            }
            visitedNames.add(callee.name)
            const declaration = readDeclarationForIdentifier(callee)
            if (declaration?.type !== 'VariableDeclarator' || declaration.init === null) {
              return undefined
            }
            return readDependencyRoleForCallee(declaration.init, dependencyRoles, visitedNames)
          }
          if (
            callee.type !== 'MemberExpression' ||
            callee.computed ||
            callee.object.type !== 'Identifier' ||
            callee.property.type !== 'Identifier'
          ) {
            return undefined
          }
          const namespaceImport = sourceCode.ast.body
            .filter((statement) => statement.type === 'ImportDeclaration')
            .find((statement) =>
              statement.specifiers.some(
                (specifier) =>
                  specifier.type === 'ImportNamespaceSpecifier' && specifier.local.name === callee.object.name,
              ),
            )
          if (namespaceImport === undefined || typeof namespaceImport.source.value !== 'string') {
            return undefined
          }
          const filePath = resolveImportFile(filename, namespaceImport.source.value, options.configDir, options.importAliases)
          if (filePath === null) {
            return undefined
          }
          const calleeRole = readExportedRole(filePath, callee.property.name)
          return calleeRole === null
            ? undefined
            : roleMap.get(calleeRole)?.allowedInputs?.find((inputRole) => dependencyRoles.has(inputRole))
        }

        function isRoleDependencyValue(value, visitedNames) {
          if (value.type === 'Literal' || value.type === 'TemplateLiteral') {
            return true
          }
          if (value.type === 'ArrowFunctionExpression' || value.type === 'FunctionExpression') {
            return false
          }
          if (value.type === 'NewExpression') {
            return value.callee.type === 'Identifier' && isImportedRole(value.callee.name)
          }
          if (value.type !== 'Identifier') {
            return false
          }
          if (isImportedBinding(value.name)) {
            return isImportedRole(value.name)
          }
          if (visitedNames.has(value.name)) {
            return false
          }
          visitedNames.add(value.name)
          const declaration = readDeclarationForIdentifier(value)
          if (declaration === undefined) {
            return false
          }
          if (declaration.type === 'FunctionDeclaration' || declaration.type === 'ClassDeclaration') {
            return false
          }
          if (declaration.type !== 'VariableDeclarator' || declaration.init === null) {
            return false
          }
          return isRoleDependencyValue(declaration.init, visitedNames)
        }

        function isValidDependencyProperty(property, callee, visitedNames) {
          if (property.type === 'Property') {
            const propertyName = readPropertyName(property)
            if (propertyName !== null && readScalarDependencyNames(callee).has(propertyName)) {
              return true
            }
            return isValidDependencyValue(property.value, callee, visitedNames)
          }
          return property.type === 'SpreadElement' && isValidDependencyValue(property.argument, callee, visitedNames)
        }

        function isValidDependencyValue(value, callee, visitedNames) {
          if (value.type === 'ObjectExpression') {
            return value.properties.every((property) => isValidDependencyProperty(property, callee, visitedNames))
          }
          if (value.type === 'ConditionalExpression') {
            return (
              isValidDependencyValue(value.consequent, callee, visitedNames) &&
              isValidDependencyValue(value.alternate, callee, visitedNames)
            )
          }
          return isRoleDependencyValue(value, visitedNames)
        }

        function readPropertyName(property) {
          if (property.computed) {
            return null
          }
          if (property.key.type === 'Identifier') {
            return property.key.name
          }
          return property.key.type === 'Literal' && typeof property.key.value === 'string'
            ? property.key.value
            : null
        }

        function readScalarDependencyNames(callee) {
          const callableReference = readCallableReference(callee, new Set())
          if (callableReference === null) {
            return new Set()
          }
          const callableFile = resolveExportedFile(callableReference.filePath, callableReference.exportedName)
          const callableText = callableFile === null ? null : readFileText(callableFile)
          if (callableText === null) {
            return new Set()
          }
          const functionDeclaration = findExportedDeclaration(
            callableText,
            callableReference.exportedName,
          )
          const dependencyTypeName =
            functionDeclaration?.keyword === 'function'
              ? readSingleParameterTypeName(callableText, functionDeclaration.bodyIndex)
              : null
          if (dependencyTypeName === null) {
            return new Set()
          }
          const interfaceDeclaration = findExportedDeclaration(callableText, dependencyTypeName)
          const interfaceBody =
            interfaceDeclaration?.keyword === 'interface'
              ? readInterfaceBody(callableText, interfaceDeclaration.bodyIndex)
              : null
          if (interfaceBody === null) {
            return new Set()
          }
          return new Set(
            [...interfaceBody.matchAll(/readonly\s+(\w+)\??:\s*(?:string|number|boolean|undefined|null)(?:\s*\|\s*(?:undefined|null))?\s*$/gm)].map(
              (match) => match[1],
            ),
          )
        }

        function readCallableReference(callee, visitedNames) {
          if (callee.type === 'Identifier') {
            for (const statement of sourceCode.ast.body) {
              const importedReference = readImportDeclarationReference(
                statement,
                callee.name,
                filename,
                options.configDir,
                options.importAliases,
              )
              if (importedReference !== undefined && importedReference !== null) {
                return importedReference
              }
            }
            if (visitedNames.has(callee.name)) {
              return null
            }
            visitedNames.add(callee.name)
            const declaration = readDeclarationForIdentifier(callee)
            return declaration?.type === 'VariableDeclarator' && declaration.init !== null
              ? readCallableReference(declaration.init, visitedNames)
              : null
          }
          if (
            callee.type !== 'MemberExpression' ||
            callee.computed ||
            callee.object.type !== 'Identifier' ||
            callee.property.type !== 'Identifier'
          ) {
            return null
          }
          const namespaceImport = sourceCode.ast.body
            .filter((statement) => statement.type === 'ImportDeclaration')
            .find((statement) =>
              statement.specifiers.some(
                (specifier) =>
                  specifier.type === 'ImportNamespaceSpecifier' && specifier.local.name === callee.object.name,
              ),
            )
          if (namespaceImport === undefined || typeof namespaceImport.source.value !== 'string') {
            return null
          }
          const filePath = resolveImportFile(filename, namespaceImport.source.value, options.configDir, options.importAliases)
          return filePath === null ? null : { filePath, exportedName: callee.property.name }
        }

        function readDeclarationForIdentifier(identifier) {
          const topLevelDeclaration = readTopLevelDeclaration(identifier.name)
          if (topLevelDeclaration !== undefined) {
            return topLevelDeclaration
          }
          for (const scope of sourceCode.scopeManager?.scopes ?? []) {
            for (const variable of scope.variables ?? []) {
              if (!variable.references?.some((reference) => reference.identifier === identifier)) {
                continue
              }
              const definition = variable.defs?.find((item) => item.type !== 'ImportBinding')
              if (definition?.node?.type === 'VariableDeclarator') {
                return definition.node
              }
              if (definition?.node?.type === 'FunctionDeclaration' || definition?.node?.type === 'ClassDeclaration') {
                return definition.node
              }
            }
          }
          return undefined
        }

        function isImportedRole(localName) {
          for (const statement of sourceCode.ast.body) {
            const importedReference = readImportDeclarationReference(
              statement,
              localName,
              filename,
              options.configDir,
              options.importAliases,
            )
            if (importedReference !== undefined && importedReference !== null) {
              return readExportedRole(importedReference.filePath, importedReference.exportedName) !== null
            }
          }
          return false
        }

        function isImportedBinding(localName) {
          return sourceCode.ast.body.some(
            (statement) =>
              statement.type === 'ImportDeclaration' &&
              statement.specifiers.some((specifier) => specifier.local.name === localName),
          )
        }

        function readTopLevelDeclaration(name) {
          for (const statement of sourceCode.ast.body) {
            const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
            if (declaration?.type === 'FunctionDeclaration' && declaration.id?.name === name) {
              return declaration
            }
            if (declaration?.type === 'ClassDeclaration' && declaration.id?.name === name) {
              return declaration
            }
            if (declaration?.type === 'VariableDeclaration') {
              const variable = declaration.declarations.find((item) => item.id.type === 'Identifier' && item.id.name === name)
              if (variable !== undefined) {
                return variable
              }
            }
          }
          return undefined
        }

        function walkForInlineDependencyImplementations(node, dependencyRoles) {
          if (node === null || node === undefined || typeof node !== 'object') {
            return
          }

          if (reportsInlineDependencyImplementation(node, dependencyRoles)) {
            return
          }

          walkInlineDependencyImplementationChildren(node, dependencyRoles)
        }

        function reportsInlineDependencyImplementation(node, dependencyRoles) {
          if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier') {
            return false
          }
          const dependencyRole = readDependencyRole(node.callee.name, dependencyRoles)
          const dependencyArgument = node.arguments[0]
          if (
            dependencyRole === undefined ||
            dependencyArgument?.type !== 'ObjectExpression' ||
            !hasInlineFunctionImplementation(dependencyArgument)
          ) {
            return false
          }
          report(
            dependencyArgument,
            `Role '${dependencyRole}' forbids inline function implementations in dependency objects. Define the collaborator with its actual role, then pass that named collaborator. ${referenceForKnownRole(options, dependencyRole)}`,
          )
          return true
        }

        function readDependencyRole(calleeName, dependencyRoles) {
          const calleeRole = readCallableRole(calleeName)
          return calleeRole === null
            ? undefined
            : roleMap.get(calleeRole)?.allowedInputs?.find((inputRole) => dependencyRoles.has(inputRole))
        }

        function walkInlineDependencyImplementationChildren(node, dependencyRoles) {
          for (const key of Object.keys(node)) {
            if (key === 'parent') {
              continue
            }
            const child = node[key]
            if (Array.isArray(child)) {
              for (const item of child) {
                walkForInlineDependencyImplementations(item, dependencyRoles)
              }
            } else if (isAstNode(child)) {
              walkForInlineDependencyImplementations(child, dependencyRoles)
            }
          }
        }

        function readCallableRole(localName) {
          const localDeclaration = roleDeclarations.find(
            ({ node }) => readDeclarationName(node) === localName,
          )
          if (localDeclaration !== undefined) {
            return localDeclaration.roleName
          }

          for (const statement of sourceCode.ast.body) {
            const importedReference = readImportDeclarationReference(
              statement,
              localName,
              filename,
              options.configDir,
              options.importAliases,
            )
            if (importedReference !== undefined && importedReference !== null) {
              return readExportedRole(importedReference.filePath, importedReference.exportedName)
            }
          }

          return readExportedRole(filename, localName)
        }

        function hasInlineFunctionImplementation(node) {
          if (node === null || node === undefined || typeof node !== 'object') {
            return false
          }
          if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression') {
            return true
          }
          return Object.keys(node)
            .filter((key) => key !== 'parent')
            .some((key) => hasInlineFunctionInChild(node[key]))
        }

        function hasInlineFunctionInChild(child) {
          if (Array.isArray(child)) {
            return child.some((item) => hasInlineFunctionImplementation(item))
          }
          return isAstNode(child) && hasInlineFunctionImplementation(child)
        }

        function isAstNode(value) {
          return value !== null && typeof value === 'object' && value.type !== undefined
        }

        function walkForImportedFunctionCalls(node, importedFunctionBindings) {
          if (node === null || node === undefined || typeof node !== 'object') {
            return
          }

          if (
            node.type === 'CallExpression' &&
            node.callee.type === 'Identifier' &&
            importedFunctionBindings.has(node.callee.name)
          ) {
            report(
              node,
              `Role '${fileRoles.join(', ')}' forbids direct invocation of imported function '${node.callee.name}'. Pass the dependency through a constructor or parameter. ${referenceForKnownRole(options, fileRoles[0])}`,
            )
            return
          }

          for (const key of Object.keys(node)) {
            if (key === 'parent') {
              continue
            }
            const child = node[key]
            if (Array.isArray(child)) {
              for (const item of child) {
                walkForImportedFunctionCalls(item, importedFunctionBindings)
              }
            } else if (child !== null && typeof child === 'object' && child.type !== undefined) {
              walkForImportedFunctionCalls(child, importedFunctionBindings)
            }
          }
        }

        function walkForNonConstructionUsages(node, restrictedBindings, insideNew) {
          if (node === null || node === undefined || typeof node !== 'object') {
            return
          }

          if (node.type === 'NewExpression') {
            walkForNonConstructionUsages(node.callee, restrictedBindings, true)
            walkChildren(node.arguments ?? [], restrictedBindings)
            return
          }

          if (isRestrictedNonConstructionUsage(node, restrictedBindings, insideNew)) {
            return
          }

          walkNodeChildren(node, restrictedBindings)
        }

        function isRestrictedNonConstructionUsage(node, restrictedBindings, insideNew) {
          if (node.type !== 'Identifier' || insideNew || !restrictedBindings.has(node.name)) {
            return false
          }
          const roleName = restrictedBindings.get(node.name)
          report(
            node,
            `Role '${fileRoles.join(', ')}' forbids non-construction usage of '${roleName}' imports. Only 'new' is allowed. ${referenceForKnownRole(options, roleName)}`,
          )
          return true
        }

        function walkNodeChildren(node, restrictedBindings) {
          for (const key of Object.keys(node)) {
            if (key === 'parent') {
              continue
            }
            const child = node[key]
            if (Array.isArray(child)) {
              walkChildren(child, restrictedBindings)
            } else if (child !== null && typeof child === 'object' && child.type !== undefined) {
              walkForNonConstructionUsages(child, restrictedBindings, false)
            }
          }
        }

        function walkChildren(children, restrictedBindings) {
          for (const item of children) {
            walkForNonConstructionUsages(item, restrictedBindings, false)
          }
        }

        function readRelativeImportStatements() {
          return sourceCode.ast.body.filter(
            (statement) =>
              statement.type === 'ImportDeclaration' &&
              typeof statement.source.value === 'string' &&
              statement.source.value.startsWith('.'),
          )
        }

        function reportForbiddenImports(statement) {
          const resolvedFile = resolveImportFile(
            filename,
            statement.source.value,
            options.configDir,
            options.importAliases,
          )
          if (resolvedFile === null) {
            return
          }

          for (const binding of readImportedRoleBindings(statement, resolvedFile)) {
            const referencingRoles = readReferencingRoles(binding.localName)
            for (const importedRole of binding.roles) {
              const forbiddenByRoles = referencingRoles.filter((roleName) =>
                roleMap.get(roleName)?.forbiddenDependencies?.includes(importedRole),
              )
              if (forbiddenByRoles.length === 0) {
                continue
              }
              report(
                statement,
                `Forbidden dependency: this file (${forbiddenByRoles.join(', ')}) cannot import from a file exporting '${importedRole}'. ${referenceForKnownRole(options, importedRole)}`,
              )
            }
          }
        }

        function readImportedRoleBindings(statement, resolvedFile) {
          return (statement.specifiers ?? []).flatMap((specifier) => {
            if (specifier.type === 'ImportSpecifier') {
              const importedName =
                specifier.imported.type === 'Identifier'
                  ? specifier.imported.name
                  : specifier.imported.value
              const importedRole = readExportedRole(resolvedFile, importedName)
              return importedRole === null
                ? []
                : [{
                  localName: specifier.local.name,
                  roles: [importedRole],
                }]
            }
            if (
              specifier.type === 'ImportNamespaceSpecifier' ||
              specifier.type === 'ImportDefaultSpecifier'
            ) {
              return [{
                localName: specifier.local.name,
                roles: readAllExportedRoles(resolvedFile),
              }]
            }
            return []
          })
        }

        function readReferencingRoles(localName) {
          const references = readImportReferences(localName)
          if (references.length === 0) {
            return []
          }
          const referencingRoles = roleDeclarations
            .filter(({ node }) => declarationReachesReferences(node, references, new Set()))
            .map(({ roleName }) => roleName)
          return referencingRoles.length > 0
            ? [...new Set(referencingRoles)]
            : [...new Set(fileRoles)]
        }

        function declarationReachesReferences(node, targetReferences, visitedNodes) {
          if (visitedNodes.has(node)) {
            return false
          }
          visitedNodes.add(node)
          if (targetReferences.some((reference) => isNodeInside(reference, node))) {
            return true
          }

          for (const variable of readLocalVariables()) {
            const isReferencedByDeclaration = variable.references.some((reference) =>
              isNodeInside(reference.identifier, node),
            )
            if (!isReferencedByDeclaration) {
              continue
            }
            for (const definition of variable.defs ?? []) {
              const dependencyNode = definition.node
              if (
                dependencyNode?.range !== undefined &&
                declarationReachesReferences(dependencyNode, targetReferences, visitedNodes)
              ) {
                return true
              }
            }
          }
          return false
        }

        function readLocalVariables() {
          const variables = []
          for (const scope of sourceCode.scopeManager?.scopes ?? []) {
            for (const variable of scope.variables ?? []) {
              if (variable.defs?.some((definition) => definition.type !== 'ImportBinding')) {
                variables.push(variable)
              }
            }
          }
          return variables
        }

        function readImportReferences(localName) {
          const references = []
          for (const scope of sourceCode.scopeManager?.scopes ?? []) {
            for (const variable of scope.variables ?? []) {
              const isMatchingImport =
                variable.name === localName &&
                variable.defs?.some((definition) => definition.type === 'ImportBinding')
              if (isMatchingImport) {
                references.push(...variable.references.map((reference) => reference.identifier))
              }
            }
          }
          return references
        }

        function readAllExportedRoles(filePath) {
          const sourceText = readFileText(filePath)
          if (sourceText === null) {
            return []
          }

          const roles = []
          const lines = sourceText.split('\n')
          for (let i = 0; i < lines.length; i++) {
            const roleName = parseSingleRoleName(lines[i], `at ${filePath}:${i + 1}`)
            if (roleName === null) {
              continue
            }

            for (let j = i + 1; j < lines.length; j++) {
              const trimmed = lines[j].trim()
              if (trimmed === '' || trimmed.startsWith('*') || trimmed.startsWith('/**')) {
                continue
              }
              if (/^export\s+(?:interface|type|function|class)\s+\w+/.test(trimmed)) {
                roles.push(roleName)
              }
              break
            }
          }
          return roles
        }

        function validateFunctionContract(node, role, name) {
          if (role.requiresDecoratorSignature === true && !hasDecoratorSignature(node)) {
            report(
              node,
              `Role '${role.name}' requires a decorator signature on '${name}'. ${referenceForKnownRole(options, role.name)}`,
            )
            return
          }

          if (Array.isArray(role.returns)) {
            validateReturnShapes(node, role, name)
          }

          if (!validateAllowedInputs(node, role, name)) {
            return
          }

          if (Array.isArray(role.allowedOutputs)) {
            const outputRoles = readOutputTypeRoles(node.returnType, filename)
            if (outputRoles === null || !outputRoles.every((r) => role.allowedOutputs.includes(r))) {
              report(
                node,
                `Role '${role.name}' only allows outputs [${role.allowedOutputs.join(', ')}] on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
            }
          }
        }

        function validateAllowedInputs(node, role, name) {
          if (!Array.isArray(role.allowedInputs)) {
            return true
          }
          if (role.allowsUnclassifiedInputs === true) {
            const hasDisallowedInput = node.params.some((param) => {
              const inputRole = readTypeRole(param.typeAnnotation, filename)
              return inputRole !== null && !role.allowedInputs.includes(inputRole)
            })
            if (!hasDisallowedInput) {
              return true
            }
            reportDisallowedInput(node, role, name)
            return false
          }
          if (node.params.length !== 1) {
            report(
              node,
              `Role '${role.name}' must accept exactly one parameter on '${name}'. ${referenceForKnownRole(options, role.name)}`,
            )
            return false
          }
          const inputRole = readTypeRole(node.params[0].typeAnnotation, filename)
          if (inputRole !== null && role.allowedInputs.includes(inputRole)) {
            return true
          }
          reportDisallowedInput(node, role, name)
          return false
        }

        function reportDisallowedInput(node, role, name) {
          report(
            node,
            `Role '${role.name}' only allows inputs [${role.allowedInputs.join(', ')}] on '${name}'. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function validateReturnShapes(node, role, name) {
          const returnType = unwrapTypeAnnotation(node.returnType)
          if (returnType?.type !== 'TSUnionType') {
            report(
              node,
              `Role '${role.name}' requires explicit success and failure return branches on '${name}'. ${referenceForKnownRole(options, role.name)}`,
            )
            return
          }

          for (const requiredShape of role.returns) {
            const branch = returnType.types.find(
              (member) => readSuccessDiscriminator(member) === requiredShape.success,
            )
            if (branch === undefined) {
              report(
                node,
                `Role '${role.name}' requires explicit success and failure return branches on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
              return
            }

            const values = readNonDiscriminatorProperties(branch)
            if (values.length === 0) {
              report(
                node,
                `Role '${role.name}' requires a value on its ${requiredShape.success ? 'success' : 'failure'} branch on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
              return
            }

            const requiredRole = requiredShape['*']
            if (
              requiredRole !== '*' &&
              !values.some((property) => readTypeRole(property.typeAnnotation, filename) === requiredRole)
            ) {
              report(
                node,
                `Role '${role.name}' requires its ${requiredShape.success ? 'success' : 'failure'} branch to return role '${requiredRole}' on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
              return
            }
          }
        }

        function readSuccessDiscriminator(typeNode) {
          if (typeNode.type !== 'TSTypeLiteral') {
            return null
          }
          const successProperty = typeNode.members.find(
            (member) => member.type === 'TSPropertySignature' && readMemberName(member.key) === 'success',
          )
          const successType = unwrapTypeAnnotation(successProperty?.typeAnnotation)
          if (successType?.type !== 'TSLiteralType') {
            return null
          }
          const literal = successType.literal
          return literal?.type === 'Literal' && typeof literal.value === 'boolean'
            ? literal.value
            : null
        }

        function readNonDiscriminatorProperties(typeNode) {
          if (typeNode.type !== 'TSTypeLiteral') {
            return []
          }
          return typeNode.members.filter(
            (member) =>
              member.type === 'TSPropertySignature' && readMemberName(member.key) !== 'success',
          )
        }

        function validateVariableContract(node, role, name) {
          if (role.requiresStringLiteralConstant !== true) {
            return
          }
          const initializer = unwrapExpression(node.declarations[0]?.init)
          if (node.kind === 'const' && isStringLiteral(initializer)) {
            return
          }
          report(
            node,
            `Role '${role.name}' requires a string-literal constant on '${name}'. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function validateInterfaceContract(node, role, name) {
          if (role.mustBeDataStructure === true && hasCallableTypeMembers(node.body.body)) {
            report(
              node,
              `Role '${role.name}' does not allow methods on '${name}'. ${referenceForKnownRole(options, role.name)}`,
            )
          }

          if (role.forbiddenInlineCallableMembers === true && hasInlineCallableMembers(node.body.body)) {
            report(
              node,
              `Role '${role.name}' forbids inline callable members on '${name}'. ${referenceForKnownRole(options, role.name)}`,
            )
          }
        }

        function validateTypeAliasContract(node, role, name) {
          validateIndexedAccessTypeRole(node, role, name)
          if (role.mustBeDataStructure === true) {
            const result = inspectDataStructureType(node.typeAnnotation)
            if (!result.isDataStructure) {
              report(
                node,
                `Role '${role.name}' must be a data structure on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
              return
            }
            if (result.hasCallableMember) {
              report(
                node,
                `Role '${role.name}' does not allow methods on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
              return
            }
          }
          if (role.requiresUnion !== true || node.typeAnnotation.type === 'TSUnionType') {
            return
          }
          report(
            node,
            `Role '${role.name}' requires a union type on '${name}'. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function validateIndexedAccessTypeRole(node, role, name) {
          const requiredRole = role.requiresIndexedAccessTypeFromRole
          if (typeof requiredRole !== 'string') {
            return
          }
          const sourceName = readIndexedAccessTypeQueryName(node.typeAnnotation)
          const sourceDeclaration = roleDeclarations.find(
            (declaration) =>
              declaration.roleName === requiredRole &&
              readDeclarationName(declaration.node) === sourceName,
          )
          if (sourceDeclaration !== undefined) {
            return
          }
          report(
            node,
            `Role '${role.name}' requires an indexed access type derived from role '${requiredRole}' on '${name}'. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function inspectDataStructureType(typeNode) {
          if (
            typeNode.type === 'TSTypeReference' &&
            typeNode.typeName?.type === 'Identifier' &&
            typeNode.typeName.name === 'Readonly' &&
            typeNode.typeArguments?.params.length === 1
          ) {
            return inspectDataStructureType(typeNode.typeArguments.params[0])
          }
          if (typeNode.type === 'TSTypeLiteral') {
            return {
              isDataStructure: true,
              hasCallableMember: hasCallableTypeMembers(typeNode.members),
            }
          }
          if (typeNode.type === 'TSUnionType' || typeNode.type === 'TSIntersectionType') {
            const members = typeNode.types.map(inspectDataStructureType)
            return {
              isDataStructure: members.every((member) => member.isDataStructure),
              hasCallableMember: members.some((member) => member.hasCallableMember),
            }
          }
          if (isZodInferType(typeNode)) {
            return { isDataStructure: true, hasCallableMember: false }
          }
          return { isDataStructure: false, hasCallableMember: false }
        }

        function isZodInferType(typeNode) {
          return (
            typeNode.type === 'TSTypeReference' &&
            typeNode.typeName?.type === 'TSQualifiedName' &&
            typeNode.typeName.left?.type === 'Identifier' &&
            typeNode.typeName.left.name === 'z' &&
            typeNode.typeName.right?.type === 'Identifier' &&
            typeNode.typeName.right.name === 'infer'
          )
        }

        function hasCallableTypeMembers(members) {
          return members.some((member) => {
            if (
              member.type === 'TSMethodSignature' ||
              member.type === 'TSCallSignatureDeclaration' ||
              member.type === 'TSConstructSignatureDeclaration'
            ) {
              return true
            }
            return (
              member.type === 'TSPropertySignature' &&
              isCallableTypeAnnotation(member.typeAnnotation)
            )
          })
        }

        function hasInlineCallableMembers(members) {
          return members.some((member) => {
            if (
              member.type === 'TSMethodSignature' ||
              member.type === 'TSCallSignatureDeclaration' ||
              member.type === 'TSConstructSignatureDeclaration'
            ) {
              return true
            }
            return member.type === 'TSPropertySignature' && isCallableTypeAnnotation(member.typeAnnotation)
          })
        }

        function unwrapExpression(node) {
          if (
            node?.type === 'TSAsExpression' ||
            node?.type === 'TSTypeAssertion' ||
            node?.type === 'TSNonNullExpression' ||
            node?.type === 'TSInstantiationExpression'
          ) {
            return unwrapExpression(node.expression)
          }
          return node
        }

        function isStringLiteral(node) {
          return (
            (node?.type === 'Literal' && typeof node.value === 'string') ||
            (node?.type === 'StringLiteral' && typeof node.value === 'string')
          )
        }

        function readStringLiteralValue(node) {
          if (node?.type === 'TSLiteralType') {
            return readStringLiteralValue(node.literal)
          }
          return isStringLiteral(node) ? node.value : null
        }

        function hasDecoratorSignature(node) {
          if (hasDecoratorParameters(node.params)) {
            return true
          }

          const returnType = unwrapTypeAnnotation(node.returnType)
          return returnType?.type === 'TSFunctionType' && hasDecoratorParameters(returnType.params)
        }

        function hasDecoratorParameters(params) {
          return params.length === 2 && containsDecoratorContextType(params[1]?.typeAnnotation)
        }

        function containsDecoratorContextType(typeAnnotation) {
          const typeNode = unwrapTypeAnnotation(typeAnnotation)
          if (typeNode?.type === 'TSUnionType') {
            return typeNode.types.some(containsDecoratorContextType)
          }
          if (typeNode?.type !== 'TSTypeReference' || typeNode.typeName?.type !== 'Identifier') {
            return false
          }
          return DECORATOR_CONTEXT_TYPES.has(typeNode.typeName.name)
        }

        function unwrapTypeAnnotation(typeAnnotation) {
          return typeAnnotation?.type === 'TSTypeAnnotation'
            ? typeAnnotation.typeAnnotation
            : typeAnnotation
        }

        function validateClassContract(node, role, name) {
          validatePublicMethodCount(node, role, name)
          validateRequiredPrivateMembers(node, role, name)
          validateRequiredPrivateConstructor(node, role, name)
          validateStaticFactoryMethods(node, role, name)
          validateStaticMethodNames(node, role, name)
          validateCallableMemberConstraints(node, role, name)
          validateDataMemberRequirements(node, role, name)
          validateDataMemberConstraint(
            node,
            role,
            name,
            role.requiresPrivateDataMembers === true,
            (member) => member.accessibility === 'private',
            'private',
          )
          validateDataMemberConstraint(
            node,
            role,
            name,
            role.requiresReadonlyDataMembers === true,
            (member) => member.readonly,
            'readonly',
          )
          validateClassMethodContracts(node, role, name)
        }

        function validateRequiredPrivateConstructor(node, role, name) {
          if (role.requiresPrivateConstructor !== true) {
            return
          }

          const constructor = node.body.body.find(
            (member) => member.type === 'MethodDefinition' && member.kind === 'constructor',
          )
          if (constructor?.accessibility === 'private') {
            return
          }

          report(
            node,
            `Role '${role.name}' requires a private constructor on '${name}'. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function validateStaticFactoryMethods(node, role, name) {
          if (!Array.isArray(role.requiredStaticFactoryMethodNamePrefixes)) {
            return
          }

          const prefixes = role.requiredStaticFactoryMethodNamePrefixes
          const factoryMethods = node.body.body.flatMap((member) => {
            if (
              member.type !== 'MethodDefinition' ||
              member.static !== true ||
              member.kind === 'constructor'
            ) {
              return []
            }
            const methodName = readMemberName(member.key)
            return methodName !== null && prefixes.some((prefix) => methodName.startsWith(prefix))
              ? [{ member, methodName }]
              : []
          })
          if (factoryMethods.length === 0) {
            const allowedNames = role.allowedStaticMethodNames ?? []
            const hasAllowedStatic = node.body.body.some((member) => {
              if (
                member.type !== 'MethodDefinition' ||
                member.static !== true ||
                member.kind === 'constructor'
              ) {
                return false
              }
              const methodName = readMemberName(member.key)
              return methodName !== null && allowedNames.includes(methodName)
            })
            if (hasAllowedStatic) {
              return
            }
            const formattedPrefixes = prefixes.map((prefix) => `'${prefix}'`).join(', ')
            report(
              node,
              `Role '${role.name}' requires at least one static factory method beginning with one of ${formattedPrefixes} on '${name}'. ${referenceForKnownRole(options, role.name)}`,
            )
            return
          }

          if (role.requiresStaticFactoryMethodParameters !== true) {
            return
          }
          factoryMethods
            .filter(({ member }) => member.value.params.length === 0)
            .forEach(({ member, methodName }) => {
              report(
                member,
                `Role '${role.name}' requires static factory method '${methodName}' on '${name}' to accept at least one parameter. ${referenceForKnownRole(options, role.name)}`,
              )
            })
        }

        function validateStaticMethodNames(node, role, name) {
          if (role.forbidNonFactoryStaticMethods !== true) {
            return
          }

          const prefixes = role.requiredStaticFactoryMethodNamePrefixes ?? []
          const allowedNames = role.allowedStaticMethodNames ?? []
          for (const member of node.body.body) {
            if (
              member.type !== 'MethodDefinition' ||
              member.static !== true ||
              member.kind === 'constructor'
            ) {
              continue
            }

            const methodName = readMemberName(member.key)
            if (methodName === null) {
              continue
            }

            if (prefixes.some((prefix) => methodName.startsWith(prefix))) {
              continue
            }

            if (!allowedNames.includes(methodName)) {
              report(
                member,
                `Role '${role.name}' does not allow static method '${methodName}' on '${name}'. Static members must be factories beginning with ${formatNames(prefixes)} or one of the allowed statics ${formatNames(allowedNames)}. ${referenceForKnownRole(options, role.name)}`,
              )
              continue
            }

            if (member.value.params.length !== 0) {
              report(
                member,
                `Role '${role.name}' requires allowed static '${methodName}' on '${name}' to be a zero-argument accessor. ${referenceForKnownRole(options, role.name)}`,
              )
            }

            if (!returnsDeclaringType(member, name)) {
              report(
                member,
                `Role '${role.name}' requires allowed static '${methodName}' on '${name}' to return '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
            }
          }
        }

        function formatNames(names) {
          return names.map((entry) => `'${entry}'`).join(', ')
        }

        function returnsDeclaringType(member, name) {
          const returnType = unwrapTypeAnnotation(member.value.returnType)
          return (
            returnType?.type === 'TSTypeReference' &&
            returnType.typeName?.type === 'Identifier' &&
            returnType.typeName.name === name
          )
        }

        function validatePublicMethodCount(node, role, name) {
          if (typeof role.minPublicMethods === 'number') {
            const publicMethodCount = countPublicMethods(node)
            if (publicMethodCount < role.minPublicMethods) {
              report(
                node,
                `Role '${role.name}' requires at least ${role.minPublicMethods} public method(s) on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
            }
          }

          if (typeof role.maxPublicMethods === 'number') {
            const maxCount = countPublicMethods(node)
            if (maxCount > role.maxPublicMethods) {
              report(
                node,
                `Role '${role.name}' allows at most ${role.maxPublicMethods} public method(s) on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
            }
          }
        }

        function validateRequiredPrivateMembers(node, role, name) {
          if (!Array.isArray(role.requiredPrivateMembers)) {
            return
          }

          for (const privateMemberName of role.requiredPrivateMembers) {
            if (!hasRequiredPrivateMember(node, privateMemberName)) {
              report(
                node,
                `Role '${role.name}' requires private member '${privateMemberName}' on '${name}'. ${referenceForKnownRole(options, role.name)}`,
              )
            }
          }
        }

        function validateClassMethodContracts(node, role, name) {
          if (!hasClassMethodContracts(role)) {
            return
          }

          for (const member of node.body.body) {
            if (reportsDynamicPublicCallableName(member, role)) {
              continue
            }
            for (const callableMember of readPublicCallableMembers(member)) {
              if (callableMember.functionNode === null) {
                continue
              }

              validateFunctionContract(
                callableMember.functionNode,
                role,
                `${name}.${callableMember.methodName}`,
              )
              validateOutputMethodName(callableMember, role)
            }
          }
        }

        function hasClassMethodContracts(role) {
          return (
            Array.isArray(role.allowedInputs) ||
            Array.isArray(role.allowedOutputs) ||
            typeof role.outputMethodNameMatches === 'string'
          )
        }

        function validateOutputMethodName(callableMember, role) {
          if (
            typeof role.outputMethodNameMatches !== 'string' ||
            !Array.isArray(role.allowedOutputs)
          ) {
            return
          }

          const outputRoles = readOutputTypeRoles(callableMember.functionNode.returnType, filename)
          if (
            outputRoles === null ||
            !outputRoles.some((outputRole) => role.allowedOutputs.includes(outputRole))
          ) {
            return
          }

          if (new RegExp(role.outputMethodNameMatches).test(callableMember.methodName)) {
            return
          }

          report(
            callableMember.member,
            `Role '${role.name}' requires aggregate-returning method '${callableMember.methodName}' to match '${role.outputMethodNameMatches}'. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function reportsDynamicPublicCallableName(member, role) {
          if (
            !isPublicCallableMethodOrField(member) ||
            isPrivateMember(member) ||
            (member.accessibility !== 'public' && member.accessibility != null) ||
            (member.key.type === 'Identifier' && !member.computed) ||
            (member.key.type === 'Literal' && typeof member.key.value === 'string') ||
            (member.key.type === 'TemplateLiteral' && member.key.expressions.length === 0)
          ) {
            return false
          }

          const functionNode =
            member.type === 'MethodDefinition' || member.type === 'TSAbstractMethodDefinition'
              ? member.value
              : readCallableFieldFunctionNode(member)
          const outputRoles = readOutputTypeRoles(functionNode?.returnType, filename)
          if (
            outputRoles === null ||
            !Array.isArray(role.allowedOutputs) ||
            !outputRoles.some((outputRole) => role.allowedOutputs.includes(outputRole))
          ) {
            return false
          }

          report(
            member,
            `Role '${role.name}' requires a statically named public callable member so its contract can be validated. ${referenceForKnownRole(options, role.name)}`,
          )
          return true
        }

        function isPublicCallableMethodOrField(member) {
          if (member.type === 'MethodDefinition' || member.type === 'TSAbstractMethodDefinition') {
            return member.kind === 'method'
          }
          return isDataFieldMember(member) && isCallableFieldMember(member)
        }

        function readPublicCallableMembers(member) {
          if (
            (member.type === 'MethodDefinition' || member.type === 'TSAbstractMethodDefinition') &&
            member.kind === 'constructor'
          ) {
            return member.value.params.flatMap(readPublicCallableConstructorParameterProperty)
          }

          if (isPrivateMember(member)) {
            return []
          }

          if (member.accessibility !== 'public' && member.accessibility != null) {
            return []
          }

          if (member.type === 'MethodDefinition' || member.type === 'TSAbstractMethodDefinition') {
            if (member.kind !== 'method') {
              return []
            }

            return readMemberName(member.key) === null
              ? []
              : [{
                  functionNode: member.value,
                  member,
                  methodName: readMemberName(member.key),
                }]
          }

          if (!isDataFieldMember(member) || !isCallableFieldMember(member)) {
            return []
          }

          const methodName = readMemberName(member.key)
          if (methodName === null) {
            return []
          }

          return [{
            functionNode: readCallableFieldFunctionNode(member),
            member,
            methodName,
          }]
        }

        function readCallableFieldFunctionNode(member) {
          if (isCallableTypeAnnotation(member.typeAnnotation)) {
            return member.typeAnnotation.typeAnnotation
          }

          return isFunctionExpression(member.value) ? member.value : null
        }

        function readPublicCallableConstructorParameterProperty(parameterProperty) {
          if (
            parameterProperty.type !== 'TSParameterProperty' ||
            (parameterProperty.accessibility !== 'public' &&
              parameterProperty.accessibility != null)
          ) {
            return []
          }

          const parameter = unwrapParameterProperty(parameterProperty.parameter)
          if (parameter?.type !== 'Identifier') {
            return []
          }

          if (isCallableTypeAnnotation(parameter.typeAnnotation)) {
            return [{
              functionNode: parameter.typeAnnotation.typeAnnotation,
              member: parameterProperty,
              methodName: parameter.name,
            }]
          }

          if (!isFunctionExpression(parameterProperty.parameter?.right)) {
            return []
          }

          return [{
            functionNode: parameterProperty.parameter.right,
            member: parameterProperty,
            methodName: parameter.name,
          }]
        }

        function validateCallableMemberConstraints(node, role, name) {
          if (role.forbiddenCallableDataMembers !== true) {
            return
          }

          const callableMemberNames = readCallableInstanceMemberNames(node)
          if (callableMemberNames.length === 0) {
            return
          }

          report(
            node,
            `Role '${role.name}' forbids callable instance data members on '${name}'. Found [${callableMemberNames.join(', ')}]. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function validateDataMemberRequirements(node, role, name) {
          if (role.requiresDataMembers !== true) {
            return
          }

          const excludedMemberNames = new Set(normalizeRequiredPrivateMembers(role))
          const hasDataMember = readInstanceDataMembers(node).some(
            (member) => !member.callable && !excludedMemberNames.has(member.name),
          )
          if (hasDataMember) {
            return
          }

          report(
            node,
            `Role '${role.name}' requires at least one non-callable instance data member on '${name}'. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function validateDataMemberConstraint(node, role, name, required, isValid, constraint) {
          if (!required) {
            return
          }
          const exposedMembers = readInstanceDataMembers(node)
            .filter((member) => !isValid(member))
            .map((member) => member.name)
          if (exposedMembers.length === 0) {
            return
          }
          report(
            node,
            `Role '${role.name}' requires ${constraint} instance data members on '${name}'. Found [${exposedMembers.join(', ')}]. ${referenceForKnownRole(options, role.name)}`,
          )
        }

        function countPublicMethods(classNode) {
          return classNode.body.body.filter(
            (member) =>
              member.type === 'MethodDefinition' &&
              member.kind !== 'constructor' &&
              (member.accessibility === 'public' || member.accessibility == null),
          ).length
        }

        function hasRequiredPrivateMember(classNode, privateMemberName) {
          const normalizedPrivateMemberName = normalizeRequiredPrivateMemberName(privateMemberName)
          return classNode.body.body.some(
            (member) =>
              isPrivateMember(member) &&
              readMemberName(member.key) === normalizedPrivateMemberName,
          )
        }

        function normalizeRequiredPrivateMemberName(privateMemberName) {
          return privateMemberName.startsWith('#')
            ? privateMemberName.slice(1)
            : privateMemberName
        }

        function normalizeRequiredPrivateMembers(role) {
          if (!Array.isArray(role.requiredPrivateMembers)) {
            return []
          }

          return role.requiredPrivateMembers.map(normalizeRequiredPrivateMemberName)
        }

        function isPrivateMember(member) {
          return (
            member.accessibility === 'private' ||
            member.key?.type === 'PrivateIdentifier'
          )
        }

        function readCallableInstanceMemberNames(classNode) {
          return readInstanceDataMembers(classNode)
            .filter((member) => member.callable)
            .map((member) => member.name)
        }

        function readInstanceDataMembers(classNode) {
          return classNode.body.body.flatMap((member) => {
            if (isStaticMember(member)) {
              return []
            }

            if (isDataFieldMember(member)) {
              const name = readMemberName(member.key)
              return name === null
                ? []
                : [{
                  callable: isCallableFieldMember(member),
                  accessibility: member.accessibility,
                  name,
                  readonly: member.readonly === true,
                }]
            }

            if (isConstructorDefinition(member)) {
              return member.value.params.flatMap(readConstructorParameterProperty)
            }

            return []
          })
        }

        function isStaticMember(member) {
          return member.static === true
        }

        function isDataFieldMember(member) {
          return (
            member.type === 'PropertyDefinition' ||
            member.type === 'AccessorProperty' ||
            member.type === 'ClassProperty' ||
            member.type === 'FieldDefinition'
          )
        }

        function isConstructorDefinition(member) {
          return member.type === 'MethodDefinition' && member.kind === 'constructor'
        }

        function readConstructorParameterProperty(param) {
          if (param.type !== 'TSParameterProperty') {
            return []
          }

          const parameter = unwrapParameterProperty(param.parameter)
          if (parameter?.type !== 'Identifier') {
            return []
          }

          return [{
            callable: isCallableParameterProperty(param, parameter),
            accessibility: param.accessibility,
            name: parameter.name,
            readonly: param.readonly === true,
          }]
        }

        function unwrapParameterProperty(parameter) {
          return parameter?.type === 'AssignmentPattern'
            ? parameter.left
            : parameter
        }

        function isCallableFieldMember(member) {
          return (
            isCallableTypeAnnotation(member.typeAnnotation) ||
            isFunctionExpression(member.value)
          )
        }

        function isCallableParameterProperty(param, parameter) {
          return (
            isCallableTypeAnnotation(parameter.typeAnnotation) ||
            isFunctionExpression(param.parameter?.right)
          )
        }

        function isCallableTypeAnnotation(typeAnnotation) {
          return typeAnnotation?.type === 'TSTypeAnnotation' &&
            typeAnnotation.typeAnnotation?.type === 'TSFunctionType'
        }

        function isFunctionExpression(node) {
          return node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression'
        }

        function readMemberName(key) {
          if (key?.type === 'Identifier' || key?.type === 'PrivateIdentifier') {
            return key.name
          }

          if (key?.type === 'Literal' && typeof key.value === 'string') {
            return key.value
          }

          if (key?.type === 'TemplateLiteral' && key.expressions.length === 0) {
            return key.quasis[0]?.value.cooked ?? null
          }

          return null
        }

        function readOutputTypeRoles(typeAnnotation, currentFile) {
          if (typeAnnotation === null || typeAnnotation === undefined) {
            return null
          }
          if (typeAnnotation.type !== 'TSTypeAnnotation') {
            return null
          }
          return resolveTypeNodeRoles(typeAnnotation.typeAnnotation, currentFile)
        }

        function resolveTypeNodeRoles(typeNode, currentFile) {
          if (typeNode.type === 'TSUnionType') {
            const memberRoleSets = typeNode.types.map((member) =>
              resolveTypeNodeRoles(member, currentFile),
            )
            if (memberRoleSets.some((roles) => roles === null)) {
              return null
            }
            return memberRoleSets.flat()
          }

          if (typeNode.type === 'TSArrayType') {
            return resolveTypeNodeRoles(typeNode.elementType, currentFile)
          }

          if (
            typeNode.type === 'TSTypeReference' &&
            typeNode.typeName?.type === 'Identifier' &&
            typeNode.typeName.name === 'Promise'
          ) {
            const typeArgs = typeNode.typeArguments?.params ?? typeNode.typeParameters?.params
            if (!Array.isArray(typeArgs) || typeArgs.length !== 1) {
              return null
            }
            return resolveTypeNodeRoles(typeArgs[0], currentFile)
          }

          if (typeNode.type === 'TSVoidKeyword') {
            return []
          }

          if (typeNode.type === 'TSTypeReference' && typeNode.typeName?.type === 'Identifier') {
            const localTypeName = typeNode.typeName.name
            const importedReference = readImportedReference(localTypeName, currentFile)
            const resolvedRole =
              importedReference !== null
                ? readExportedRole(importedReference.filePath, importedReference.exportedName)
                : readExportedRole(currentFile, localTypeName)
            return resolvedRole !== null ? [resolvedRole] : null
          }

          return null
        }

        function readTypeRole(typeAnnotation, currentFile) {
          if (typeAnnotation === null || typeAnnotation === undefined) {
            return null
          }

          if (typeAnnotation.type !== 'TSTypeAnnotation') {
            return null
          }

          const innerType = unwrapSupportedTypeReference(typeAnnotation.typeAnnotation)
          if (innerType === null) {
            return null
          }

          const localTypeName = innerType.typeName.name
          const importedReference = readImportedReference(localTypeName, currentFile)
          if (importedReference !== null) {
            return readExportedRole(importedReference.filePath, importedReference.exportedName)
          }

          return readExportedRole(currentFile, localTypeName)
        }

        function unwrapSupportedTypeReference(typeNode) {
          if (typeNode.type !== 'TSTypeReference' || typeNode.typeName.type !== 'Identifier') {
            return null
          }

          if (typeNode.typeName.name !== 'Promise') {
            return typeNode
          }

          const promiseTypeArguments =
            typeNode.typeArguments?.params ?? typeNode.typeParameters?.params
          if (!Array.isArray(promiseTypeArguments) || promiseTypeArguments.length !== 1) {
            return null
          }

          return unwrapSupportedTypeReference(promiseTypeArguments[0])
        }

        function readImportedReference(localTypeName, currentFile) {
          const cacheKey = `${currentFile}::${localTypeName}`
          if (importCache.has(cacheKey)) {
            return importCache.get(cacheKey)
          }

          for (const statement of sourceCode.ast.body) {
            const importedReference = readImportDeclarationReference(
              statement,
              localTypeName,
              currentFile,
              options.configDir,
              options.importAliases,
            )
            if (importedReference !== undefined) {
              importCache.set(cacheKey, importedReference)
              return importedReference
            }
          }

          importCache.set(cacheKey, null)
          return null
        }

        function readExportedRole(filePath, exportedName) {
          const exportedFile = resolveExportedFile(filePath, exportedName)
          if (exportedFile === null) {
            return null
          }
          return readDirectExportRole(exportedFile, exportedName)
        }

        function readDirectExportRole(filePath, exportedName) {
          const sourceText = readFileText(filePath)
          if (sourceText === null) {
            return null
          }
          const declaration = findExportedDeclaration(sourceText, exportedName)
          if (declaration === null) {
            return null
          }
          const prefix = sourceText.slice(0, declaration.exportIndex)
          const jsDocComments = [...prefix.matchAll(/\/\*\*[\s\S]*?\*\//g)]
          const commentMatch = jsDocComments.at(-1)
          if (commentMatch?.[0] === undefined) {
            return null
          }
          return parseSingleRoleName(commentMatch[0], `on '${exportedName}' in ${filePath}`)
        }

        function resolveExportedFile(filePath, exportedName, visited = new Set()) {
          if (visited.has(filePath)) {
            return null
          }
          visited.add(filePath)

          const sourceText = readFileText(filePath)
          if (sourceText === null) {
            return null
          }

          if (findExportedDeclaration(sourceText, exportedName) !== null) {
            return filePath
          }

          const namedReExport = findNamedReExport(sourceText, exportedName)
          if (namedReExport !== null) {
            const resolvedPath = resolveTypeFile(filePath, namedReExport.sourcePath)
            if (resolvedPath !== null) {
              return resolveExportedFile(resolvedPath, exportedName, visited)
            }
          }

          const wildcardReExportPattern = /export\s*\*\s*from\s*['"]([^'"]+)['"]/gm
          let wildcardMatch
          while ((wildcardMatch = wildcardReExportPattern.exec(sourceText)) !== null) {
            const resolvedPath = resolveTypeFile(filePath, wildcardMatch[1])
            if (resolvedPath !== null) {
              const exportedFile = resolveExportedFile(resolvedPath, exportedName, visited)
              if (exportedFile !== null) {
                return exportedFile
              }
            }
          }

          return null
        }

        function readFileText(filePath) {
          if (fileCache.has(filePath)) {
            return fileCache.get(filePath)
          }

          if (!fs.existsSync(filePath)) {
            fileCache.set(filePath, null)
            return null
          }

          const fileText = fs.readFileSync(filePath, 'utf8')
          fileCache.set(filePath, fileText)
          return fileText
        }

        function report(node, message) {
          context.report({
            message,
            node,
          })
        }
      },
    },
  },
}

function matchesAnyPattern(filePath, patterns) {
  return patterns.some((pattern) => minimatch(filePath, pattern, { dot: true }))
}

const WORKSPACE_IGNORED_DIRECTORIES = new Set([
  'node_modules',
  'dist',
  'out-tsc',
  'test-output',
  'coverage',
])

const workspaceImplementerCache = new Map()

function readWorkspaceFileText(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8')
  } catch {
    return null
  }
}

function readWorkspaceImplementers(options) {
  const cacheKey = `${options.configDir}|${JSON.stringify(options.ignorePatterns ?? [])}|${JSON.stringify(options.importAliases ?? {})}`
  const cached = workspaceImplementerCache.get(cacheKey)
  if (cached !== undefined) {
    return cached
  }
  const implementers = buildWorkspaceImplementers(
    options.configDir,
    options.ignorePatterns ?? [],
    options.importAliases ?? {},
  )
  workspaceImplementerCache.set(cacheKey, implementers)
  return implementers
}

function buildWorkspaceImplementers(configDir, ignorePatterns, importAliases) {
  const importedByRole = new Map()
  for (const filePath of collectWorkspaceSourceFiles(configDir, ignorePatterns)) {
    const sourceText = readWorkspaceFileText(filePath)
    if (sourceText === null) {
      continue
    }
    const declarations = readRoleDeclarations(sourceText)
    if (declarations.length === 0) {
      continue
    }
    const importedReferences = readImportedReferences(filePath, sourceText, configDir, importAliases)
    for (const declaration of declarations) {
      collectDeclarationImplementerKeys(
        importedByRole,
        declaration,
        declarations,
        importedReferences,
        filePath,
      )
    }
  }
  return importedByRole
}

function collectDeclarationImplementerKeys(
  importedByRole,
  declaration,
  declarations,
  importedReferences,
  filePath,
) {
  const referencedNames = readReferencedIdentifiers(declaration.region)
  for (const reference of importedReferences) {
    if (!referencedNames.has(reference.localName)) {
      continue
    }
    addImplementerKeys(importedByRole, declaration.role, reference.keys)
  }
  for (const sibling of declarations) {
    if (sibling === declaration || !referencedNames.has(sibling.name)) {
      continue
    }
    addImplementerKeys(importedByRole, declaration.role, [
      `${normalizePath(filePath)}::${sibling.name}`,
    ])
  }
}

function addImplementerKeys(importedByRole, roleName, keys) {
  const existing = importedByRole.get(roleName) ?? new Set()
  for (const key of keys) {
    existing.add(key)
  }
  importedByRole.set(roleName, existing)
}

function readReferencedIdentifiers(region) {
  return new Set(region.match(/[A-Za-z_$][\w$]*/g) ?? [])
}

function collectWorkspaceSourceFiles(configDir, ignorePatterns) {
  const files = []
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!WORKSPACE_IGNORED_DIRECTORIES.has(entry.name)) {
          visit(path.join(directory, entry.name))
        }
        continue
      }
      if (!/\.tsx?$/.test(entry.name) || entry.name.endsWith('.d.ts')) {
        continue
      }
      const filePath = path.join(directory, entry.name)
      const relativePath = normalizePath(path.relative(configDir, filePath))
      if (!matchesAnyPattern(relativePath, ignorePatterns)) {
        files.push(filePath)
      }
    }
  }
  visit(configDir)
  return files
}

function readRoleDeclarations(sourceText) {
  const lines = sourceText.split('\n')
  const annotations = []
  for (let i = 0; i < lines.length; i++) {
    const roleName = parseSingleRoleName(lines[i], 'workspace scan')
    if (roleName !== null) {
      annotations.push({ role: roleName, line: i })
    }
  }
  const declarations = []
  for (let index = 0; index < annotations.length; index++) {
    const annotation = annotations[index]
    const name = readRoleDeclarationName(lines, annotation.line)
    if (name === null) {
      continue
    }
    const nextAnnotation = annotations[index + 1]
    const regionEnd = nextAnnotation === undefined ? lines.length : nextAnnotation.line
    declarations.push({
      role: annotation.role,
      name,
      region: lines.slice(annotation.line, regionEnd).join('\n'),
    })
  }
  return declarations
}

function readRoleDeclarationName(lines, annotationLine) {
  for (let j = annotationLine + 1; j < lines.length; j++) {
    const trimmed = lines[j].trim()
    if (
      trimmed === '' ||
      trimmed.startsWith('*') ||
      trimmed.startsWith('/**') ||
      trimmed.startsWith('//')
    ) {
      continue
    }
    const match =
      /^export\s+(?:declare\s+)?(?:async\s+)?(?:interface|type|function|class|const|enum)\s+([A-Za-z_$][\w$]*)/.exec(
        trimmed,
      )
    return match === null ? null : match[1]
  }
  return null
}

function readImportedReferences(filePath, sourceText, configDir, importAliases) {
  const references = []
  let searchIndex = 0
  while (searchIndex < sourceText.length) {
    const importIndex = sourceText.indexOf('import ', searchIndex)
    if (importIndex < 0) {
      break
    }
    searchIndex = importIndex + 'import '.length
    const fromIndex = sourceText.indexOf(' from ', importIndex)
    const statementEnd = sourceText.indexOf(';', importIndex)
    if (fromIndex < 0 || (statementEnd >= 0 && statementEnd < fromIndex)) {
      continue
    }
    const source = readModuleSpecifier(sourceText.slice(fromIndex + ' from '.length))
    if (source === null) {
      continue
    }
    const resolvedFile = resolveImportFile(filePath, source, configDir, importAliases)
    if (resolvedFile === null) {
      continue
    }
    const clause = sourceText.slice(importIndex, fromIndex)
    references.push(...readImportReferenceBindings(clause, resolvedFile, configDir, importAliases))
  }
  return references
}

function readImportReferenceBindings(clause, resolvedFile, configDir, importAliases) {
  const importedNames = readNamedImportBindings(clause)
  const localNames = readNamedImportLocalNames(clause)
  return importedNames.map((name, index) => ({
    localName: localNames[index] ?? name,
    keys: resolveImportedOrigins(resolvedFile, name, configDir, importAliases, new Set()).map(
      (origin) => `${normalizePath(origin.file)}::${origin.name}`,
    ),
  }))
}

function readNamedImportLocalNames(clause) {
  const openIndex = clause.indexOf('{')
  const closeIndex = clause.indexOf('}', openIndex + 1)
  if (openIndex < 0 || closeIndex < 0) {
    return []
  }
  return clause
    .slice(openIndex + 1, closeIndex)
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .map((part) => (part.startsWith('type ') ? part.slice('type '.length) : part))
    .map((part) => part.split(' as ').at(-1).trim())
}

function resolveImportedOrigins(filePath, exportedName, configDir, importAliases, visited) {
  const visitKey = `${normalizePath(filePath)}::${exportedName}`
  if (visited.has(visitKey)) {
    return []
  }
  visited.add(visitKey)
  const sourceText = readWorkspaceFileText(filePath)
  if (sourceText === null) {
    return []
  }
  if (declaresExport(sourceText, exportedName)) {
    return [{ file: filePath, name: exportedName }]
  }
  const origins = []
  for (const reexport of readReexportStatements(sourceText)) {
    const names =
      reexport.names === null
        ? [{ local: exportedName, exported: exportedName }]
        : reexport.names.filter((entry) => entry.exported === exportedName)
    if (names.length === 0) {
      continue
    }
    const resolvedFile = resolveImportFile(filePath, reexport.source, configDir, importAliases)
    if (resolvedFile === null) {
      continue
    }
    for (const entry of names) {
      origins.push(
        ...resolveImportedOrigins(resolvedFile, entry.local, configDir, importAliases, visited),
      )
    }
  }
  return origins
}

function declaresExport(sourceText, exportedName) {
  for (const rawLine of sourceText.split('\n')) {
    const line = rawLine.trim()
    if (!line.startsWith('export ')) {
      continue
    }
    const declaration = line.slice('export '.length).replace(/^declare\s+/, '')
    const keywordMatch = /^(interface|type|function|class|const|enum)\s+/.exec(declaration)
    if (keywordMatch === null) {
      continue
    }
    const remainder = declaration.slice(keywordMatch[0].length)
    if (!remainder.startsWith(exportedName)) {
      continue
    }
    const followingCharacter = remainder.charAt(exportedName.length)
    if (followingCharacter === '' || !/\w/.test(followingCharacter)) {
      return true
    }
  }
  return false
}

function readReexportStatements(sourceText) {
  const statements = []
  let searchIndex = 0
  while (searchIndex < sourceText.length) {
    const exportIndex = sourceText.indexOf('export ', searchIndex)
    if (exportIndex < 0) {
      break
    }
    searchIndex = exportIndex + 'export '.length
    const fromIndex = sourceText.indexOf(' from ', exportIndex)
    const statementEnd = sourceText.indexOf(';', exportIndex)
    if (fromIndex < 0 || (statementEnd >= 0 && statementEnd < fromIndex)) {
      continue
    }
    const source = readModuleSpecifier(sourceText.slice(fromIndex + ' from '.length))
    if (source === null) {
      continue
    }
    statements.push({
      names: readReexportBindings(sourceText.slice(exportIndex, fromIndex)),
      source,
    })
  }
  return statements
}

function readReexportBindings(clause) {
  if (clause.includes('*')) {
    return null
  }
  const openIndex = clause.indexOf('{')
  const closeIndex = clause.indexOf('}', openIndex + 1)
  if (openIndex < 0 || closeIndex < 0) {
    return null
  }
  return clause
    .slice(openIndex + 1, closeIndex)
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .map((part) => (part.startsWith('type ') ? part.slice('type '.length) : part))
    .map((part) => {
      const [local, exported] = part.split(' as ')
      return { local, exported: exported ?? local }
    })
}

function readModuleSpecifier(text) {
  const quoteIndex = text.search(/['"]/)
  if (quoteIndex < 0) {
    return null
  }
  const quote = text[quoteIndex]
  const endIndex = text.indexOf(quote, quoteIndex + 1)
  if (endIndex < 0) {
    return null
  }
  return text.slice(quoteIndex + 1, endIndex)
}

function readNamedImportBindings(clause) {
  const openIndex = clause.indexOf('{')
  const closeIndex = clause.indexOf('}', openIndex + 1)
  if (openIndex < 0 || closeIndex < 0) {
    return []
  }
  return clause
    .slice(openIndex + 1, closeIndex)
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .map((part) => (part.startsWith('type ') ? part.slice('type '.length) : part))
    .map((part) => part.split(' as ')[0].trim())
}

function resolveLocationChain(filePath, locations) {
  const fileDirectorySegments = normalizePath(path.dirname(filePath)).split('/')
  const matches = locations
    .map((location) => {
      const templateSegments = location.pathTemplate.split('/')
      if (fileDirectorySegments.length < templateSegments.length) {
        return null
      }
      for (let index = 0; index < templateSegments.length; index += 1) {
        const expected = templateSegments[index]
        if (!isTemplateSegment(expected) && expected !== fileDirectorySegments[index]) {
          return null
        }
      }
      return {
        concretePath: fileDirectorySegments.slice(0, templateSegments.length).join('/'),
        location,
      }
    })
    .filter((entry) => entry !== null)
    .sort(
      (left, right) =>
        left.location.pathTemplate.split('/').length -
        right.location.pathTemplate.split('/').length,
    )
  const mostSpecificByDepth = new Map()
  for (const match of matches) {
    const depth = match.location.pathTemplate.split('/').length
    const existing = mostSpecificByDepth.get(depth)
    if (
      existing === undefined ||
      templateSegmentCount(match.location.pathTemplate) <
        templateSegmentCount(existing.location.pathTemplate)
    ) {
      mostSpecificByDepth.set(depth, match)
    }
  }
  return [...mostSpecificByDepth.values()].sort(
    (left, right) =>
      left.location.pathTemplate.split('/').length -
      right.location.pathTemplate.split('/').length,
  )
}

function isTemplateSegment(segment) {
  return segment.startsWith('{') && segment.endsWith('}')
}

function templateSegmentCount(template) {
  return template.split('/').filter(isTemplateSegment).length
}

function relativeSegments(candidate, parent) {
  if (candidate === parent) {
    return []
  }
  if (!candidate.startsWith(`${parent}/`)) {
    return []
  }
  return candidate.slice(parent.length + 1).split('/')
}

function isWithinPath(candidate, parent) {
  return candidate === parent || candidate.startsWith(`${parent}/`)
}

function locationById(locations, id) {
  if (id === undefined) {
    return undefined
  }
  return locations.find((location) => location.id === id)
}

function locationRuleMatches(rule, source, target, locations) {
  if (typeof rule.sibling === 'string') {
    return siblingRuleMatches(rule.sibling, source, target, locations)
  }
  if (typeof rule.ownSubdomain === 'string') {
    return ownSubdomainRuleMatches(rule.ownSubdomain, source, target)
  }
  if (typeof rule.anySubdomain === 'string') {
    return anySubdomainRuleMatches(rule.anySubdomain, target)
  }
  return rootRuleMatches(rule.root, source, target, locations)
}

function expandAllowedImports(allowedScopes) {
  return Object.entries(allowedScopes ?? {}).flatMap(([scope, allowedLocations]) =>
    allowedLocations.flatMap((allowedLocation) => {
      if (typeof allowedLocation === 'string') {
        return [{ [scope]: allowedLocation }]
      }
      return Object.entries(allowedLocation).map(([location, roles]) => ({
        [scope]: location,
        roles,
      }))
    }),
  )
}

function ownSubdomainRuleMatches(configuredLocation, source, target) {
  if (!locationNameMatches(`/${configuredLocation}`, target.location.name)) {
    return false
  }
  return haveSameSubdomain(source, target)
}

function anySubdomainRuleMatches(configuredLocation, target) {
  if (!locationNameMatches(`/${configuredLocation}`, target.location.name)) {
    return false
  }
  return readPackageBoundaries(
    target.location.packagePath,
    concretePackagePath(target),
  ).has('subdomain')
}

function haveSameSubdomain(source, target) {
  const sourceBoundaries = readPackageBoundaries(
    source.location.packagePath,
    concretePackagePath(source),
  )
  const targetBoundaries = readPackageBoundaries(
    target.location.packagePath,
    concretePackagePath(target),
  )
  const sourceSubdomain = sourceBoundaries.get('subdomain')
  return (
    sourceSubdomain !== undefined && sourceSubdomain === targetBoundaries.get('subdomain')
  )
}

function readPackageBoundaries(packagePattern, concretePath) {
  const patternSegments = packagePattern.split('/')
  const concreteSegments = concretePath.split('/')
  const boundaries = new Map()
  for (const [index, segment] of patternSegments.entries()) {
    if (!isTemplateSegment(segment)) {
      continue
    }
    const concreteSegment = concreteSegments[index]
    if (concreteSegment !== undefined) {
      boundaries.set(segment.slice(1, -1), concreteSegment)
    }
  }
  return boundaries
}

function siblingRuleMatches(configuredLocation, source, target, locations) {
  if (!locationNameMatches(`/${configuredLocation}`, target.location.name)) {
    return false
  }
  return hasSameConcreteParent(source, target, locations)
}

function rootRuleMatches(configuredLocation, source, target, locations) {
  if (!locationNameMatches(`/${configuredLocation}`, target.location.name)) {
    return false
  }
  return isRootLocationInSourcePackage(source, target, locations)
}

function hasSameConcreteParent(source, target, locations) {
  const sourceParent = locationById(locations, source.location.parentId)
  const targetParent = locationById(locations, target.location.parentId)
  if (sourceParent?.pathTemplate !== targetParent?.pathTemplate) {
    return false
  }
  const segmentCount = sourceParent.pathTemplate.split('/').length
  const sourceParentPath = source.concretePath.split('/').slice(0, segmentCount).join('/')
  const targetParentPath = target.concretePath.split('/').slice(0, segmentCount).join('/')
  return sourceParentPath === targetParentPath
}

function isRootLocationInSourcePackage(source, target, locations) {
  const targetParent = locationById(locations, target.location.parentId)
  return (
    concretePackagePath(target) === concretePackagePath(source) &&
    targetParent?.pathTemplate === `${source.location.packagePath}/src`
  )
}

function concretePackagePath(location) {
  const segmentCount = location.location.packagePath.split('/').length
  return location.concretePath.split('/').slice(0, segmentCount).join('/')
}

function locationNameMatches(configuredName, targetName) {
  return targetName === configuredName || targetName.startsWith(`${configuredName}/`)
}

function collectForbiddenMethodCallRoles(fileRoles, roleMap) {
  const forbiddenSet = new Set()
  for (const roleName of fileRoles) {
    const role = roleMap.get(roleName)
    if (role !== undefined && Array.isArray(role.forbiddenMethodCalls)) {
      for (const dep of role.forbiddenMethodCalls) {
        forbiddenSet.add(dep)
      }
    }
  }
  return forbiddenSet
}

function isTopLevelExported(node) {
  const exportParent = readAnnotationNode(node)
  return (
    exportParent.parent?.type === 'Program' &&
    (exportParent.type === 'ExportNamedDeclaration' ||
      exportParent.type === 'ExportDefaultDeclaration')
  )
}

function readAnnotationNode(node) {
  return node.parent?.type === 'ExportNamedDeclaration' ||
    node.parent?.type === 'ExportDefaultDeclaration'
    ? node.parent
    : node
}

function readDeclarationName(node) {
  if (node.type === 'VariableDeclaration') {
    const declaration = node.declarations.length === 1 ? node.declarations[0] : undefined
    return declaration?.id.type === 'Identifier' ? declaration.id.name : null
  }

  if ('id' in node && node.id != null) {
    return node.id.name
  }

  if ('key' in node && node.key?.type === 'Identifier') {
    return node.key.name
  }

  return 'id' in node && 'name' in node ? node.name : null
}

function readRoleNames(sourceCode, node) {
  const comments = sourceCode.getCommentsBefore(node)
  const roleNames = comments.flatMap((comment) => parseAllRoleNames(comment.value))
  return [...new Set(roleNames)]
}

function matchesApprovedInstances(name, role) {
  if (!Array.isArray(role.approvedInstances)) {
    return { checked: false }
  }

  const entry = role.approvedInstances.find((instance) => instance.name === name)

  if (!entry) {
    return {
      checked: true,
      passed: false,
      reason: `'${name}' is not in approvedInstances for role '${role.name}'. Add { name: '${name}', userHasApproved: true } to approvedInstances after getting user approval.`,
    }
  }

  if (entry.userHasApproved !== true) {
    return {
      checked: true,
      passed: false,
      reason: `'${name}' has userHasApproved: false in approvedInstances for role '${role.name}'. Set userHasApproved to true after getting user approval.`,
    }
  }

  return {
    checked: true,
    passed: true,
  }
}

function matchesName(name, role) {
  if (Array.isArray(role.allowedNames)) {
    return role.allowedNames.includes(name)
  }

  if (typeof role.nameMatches === 'string') {
    return new RegExp(role.nameMatches, 'u').test(name)
  }

  return true
}

function resolveTypeFile(currentFile, importSource) {
  const sourceDir = path.dirname(currentFile)
  const basePath = path.resolve(sourceDir, importSource)
  return resolveFileFromBase(basePath)
}

function resolveImportFile(currentFile, importSource, configDir, importAliases = {}) {
  if (importSource.startsWith('.')) {
    return resolveTypeFile(currentFile, importSource)
  }

  const alias = Object.entries(importAliases).find(([prefix]) => importSource.startsWith(prefix))
  if (alias !== undefined) {
    const [prefix, target] = alias
    const aliasedPath = path.resolve(configDir, target, importSource.slice(prefix.length))
    return resolveFileFromBase(aliasedPath)
  }

  return resolveWorkspacePackageSource(currentFile, importSource)
}

function resolveFileFromBase(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.tsx'),
  ]
  return candidates.find(isFile) ?? null
}

function isFile(candidate) {
  try {
    return fs.statSync(candidate).isFile()
  } catch {
    return false
  }
}

function resolveWorkspacePackageSource(currentFile, importSource) {
  const packageName = readPackageName(importSource)
  if (packageName === null) {
    return null
  }

  try {
    const packageJsonPath = createRequire(currentFile).resolve(`${packageName}/package.json`)
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
    const packageSubpath = importSource.slice(packageName.length)
    const exportKey = packageSubpath === '' ? '.' : `.${packageSubpath}`
    const sourceEntry = resolvePackageSourceExport(packageJson.exports, exportKey)
    if (typeof sourceEntry !== 'string') {
      return null
    }
    return resolveTypeFile(packageJsonPath, sourceEntry)
  } catch {
    return null
  }
}

function resolvePackageSourceExport(exports, exportKey) {
  if (typeof exports !== 'object' || exports === null) {
    return null
  }

  const directExport = exports[exportKey]
  if (typeof directExport?.['@living-architecture/source'] === 'string') {
    return directExport['@living-architecture/source']
  }

  for (const [pattern, value] of Object.entries(exports)) {
    const wildcardIndex = pattern.indexOf('*')
    if (wildcardIndex === -1 || typeof value?.['@living-architecture/source'] !== 'string') {
      continue
    }
    const prefix = pattern.slice(0, wildcardIndex)
    const suffix = pattern.slice(wildcardIndex + 1)
    if (!exportKey.startsWith(prefix) || !exportKey.endsWith(suffix)) {
      continue
    }
    const wildcardValue = exportKey.slice(prefix.length, exportKey.length - suffix.length)
    return value['@living-architecture/source'].replaceAll('*', wildcardValue)
  }

  return null
}

function readPackageName(importSource) {
  const segments = importSource.split('/')
  if (importSource.startsWith('@')) {
    return segments.length >= 2 ? `${segments[0]}/${segments[1]}` : null
  }
  return segments[0] ?? null
}

function isInsideDirectory(filePath, directoryPath) {
  const relativePath = path.relative(directoryPath, filePath)
  return relativePath !== '' && !relativePath.startsWith('..') && !path.isAbsolute(relativePath)
}

function isNodeInside(candidate, container) {
  return candidate.range[0] >= container.range[0] && candidate.range[1] <= container.range[1]
}

function normalizePath(value) {
  return value.replaceAll('\\', '/')
}

function readRelativeFilePath(filename, configDir) {
  return path.isAbsolute(filename) ? path.relative(configDir, filename) : filename
}

const EXPORTED_DECLARATION_KEYWORDS = ['interface', 'type', 'function', 'class', 'const']

function isWordCharacter(character) {
  if (character === undefined) {
    return false
  }
  return /\w/.test(character)
}

function skipWhitespace(text, index) {
  let cursor = index
  while (cursor < text.length && /\s/.test(text[cursor])) {
    cursor += 1
  }
  return cursor
}

function matchesKeywordAt(text, index, keyword) {
  return (
    text.startsWith(keyword, index) &&
    !isWordCharacter(text[index - 1]) &&
    !isWordCharacter(text[index + keyword.length])
  )
}

function readIdentifierEnd(text, index) {
  let cursor = index
  while (cursor < text.length && isWordCharacter(text[cursor])) {
    cursor += 1
  }
  return cursor
}

function containsWholeWord(text, word) {
  let index = text.indexOf(word)
  while (index >= 0) {
    if (!isWordCharacter(text[index - 1]) && !isWordCharacter(text[index + word.length])) {
      return true
    }
    index = text.indexOf(word, index + 1)
  }
  return false
}

function matchAsyncKeyword(text, index) {
  if (!matchesKeywordAt(text, index, 'async')) {
    return index
  }
  const afterAsync = skipWhitespace(text, index + 'async'.length)
  return afterAsync === index + 'async'.length ? index : afterAsync
}

function readExportedDeclarationAt(text, exportIndex, exportedName) {
  const afterExport = skipWhitespace(text, exportIndex + 'export'.length)
  if (afterExport === exportIndex + 'export'.length) {
    return null
  }
  const keywordIndex = skipWhitespace(text, matchAsyncKeyword(text, afterExport))
  const keyword = EXPORTED_DECLARATION_KEYWORDS.find((candidate) =>
    matchesKeywordAt(text, keywordIndex, candidate),
  )
  if (keyword === undefined) {
    return null
  }
  const nameIndex = skipWhitespace(text, keywordIndex + keyword.length)
  if (nameIndex === keywordIndex + keyword.length) {
    return null
  }
  if (!text.startsWith(exportedName, nameIndex)) {
    return null
  }
  if (isWordCharacter(text[nameIndex + exportedName.length])) {
    return null
  }
  return {
    bodyIndex: skipWhitespace(text, nameIndex + exportedName.length),
    exportIndex,
    keyword,
  }
}

function findExportedDeclaration(text, exportedName) {
  let searchFrom = 0
  while (true) {
    const exportIndex = text.indexOf('export', searchFrom)
    if (exportIndex < 0) {
      return null
    }
    searchFrom = exportIndex + 1
    const declaration = readExportedDeclarationAt(text, exportIndex, exportedName)
    if (declaration !== null) {
      return declaration
    }
  }
}

function readSingleParameterTypeName(text, index) {
  let cursor = skipWhitespace(text, index)
  if (text[cursor] !== '(') {
    return null
  }
  cursor = skipWhitespace(text, cursor + 1)
  const parameterEnd = readIdentifierEnd(text, cursor)
  if (parameterEnd === cursor) {
    return null
  }
  cursor = skipWhitespace(text, parameterEnd)
  if (text[cursor] !== ':') {
    return null
  }
  cursor = skipWhitespace(text, cursor + 1)
  const typeEnd = readIdentifierEnd(text, cursor)
  return typeEnd === cursor ? null : text.slice(cursor, typeEnd)
}

function readInterfaceBody(text, index) {
  if (text[index] !== '{') {
    return null
  }
  const bodyEnd = text.indexOf('\n}', index + 1)
  return bodyEnd < 0 ? null : text.slice(index + 1, bodyEnd)
}

function matchNamedReExportAt(text, exportIndex, exportedName) {
  let cursor = skipWhitespace(text, exportIndex + 'export'.length)
  if (matchesKeywordAt(text, cursor, 'type')) {
    cursor = skipWhitespace(text, cursor + 'type'.length)
  }
  if (text[cursor] !== '{') {
    return null
  }
  const clauseEnd = text.indexOf('}', cursor + 1)
  if (clauseEnd < 0 || !containsWholeWord(text.slice(cursor + 1, clauseEnd), exportedName)) {
    return null
  }
  const fromIndex = skipWhitespace(text, clauseEnd + 1)
  if (!matchesKeywordAt(text, fromIndex, 'from')) {
    return null
  }
  const quoteIndex = skipWhitespace(text, fromIndex + 'from'.length)
  const quote = text[quoteIndex]
  if (quote !== "'" && quote !== '"') {
    return null
  }
  const quoteEnd = text.indexOf(quote, quoteIndex + 1)
  return quoteEnd < 0 ? null : { sourcePath: text.slice(quoteIndex + 1, quoteEnd) }
}

function findNamedReExport(text, exportedName) {
  let searchFrom = 0
  while (true) {
    const exportIndex = text.indexOf('export', searchFrom)
    if (exportIndex < 0) {
      return null
    }
    searchFrom = exportIndex + 1
    const namedReExport = matchNamedReExportAt(text, exportIndex, exportedName)
    if (namedReExport !== null) {
      return namedReExport
    }
  }
}

function readImportDeclarationReference(
  statement,
  localTypeName,
  currentFile,
  configDir,
  importAliases,
) {
  if (statement.type !== 'ImportDeclaration') {
    return undefined
  }

  if (typeof statement.source.value !== 'string') {
    return undefined
  }

  const importedSpecifier = (statement.specifiers ?? []).find(
    (specifier) => specifier.type === 'ImportSpecifier' && specifier.local.name === localTypeName,
  )
  if (importedSpecifier === undefined) {
    return undefined
  }

  const importedName =
    importedSpecifier.imported.type === 'Identifier'
      ? importedSpecifier.imported.name
      : importedSpecifier.imported.value
  const resolvedFile = resolveImportFile(currentFile, statement.source.value, configDir, importAliases)
  if (resolvedFile === null) {
    return null
  }

  return {
    exportedName: importedName,
    filePath: resolvedFile,
  }
}
