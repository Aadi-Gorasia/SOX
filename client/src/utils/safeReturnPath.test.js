import {safeReturnPath} from './safeReturnPath';
test.each(['https://evil.test','//evil.test','/\\evil.test','/\t/evil.test','/%2f%2fevil.test','/%5cevil.test','/%252fevil.test','javascript:alert(1)',null])('rejects unsafe destination %s',value=>expect(safeReturnPath(value)).toBeNull());
test('preserves a local game invitation and query',()=>expect(safeReturnPath('/game/abc?invite=yes#board')).toBe('/game/abc?invite=yes#board'));
