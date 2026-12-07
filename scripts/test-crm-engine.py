import importlib.util, unittest, json, os
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('engine','scripts/crm-engine.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class TestCrm(unittest.TestCase):
 def test_bruno_identity_and_origin(self):
  calls=[]
  class Response:
   def __init__(self,d):self.d=json.dumps(d).encode()
   def read(self):return self.d
  def urlopen(req,timeout):
   calls.append(req.full_url)
   if req.full_url.endswith('/metadata'):return Response({'data':{'currentWorkspace':{'id':'fc85f7c4-bfcd-473b-88d1-7d623ba44610'}}})
   return Response({'data':{'people':[]},'pageInfo':{'hasNextPage':False}})
  m.VERIFIED.clear();ctx=m.CONTEXT.set('bruno')
  try:
   with patch.dict(os.environ,{'TWENTY_BRUNO_AUTH_HEADER':'protected-test'}),patch.object(m.urllib.request,'urlopen',urlopen):self.assertEqual(m.listing('people'),[])
   self.assertEqual(calls,['https://bruno.crm.felipedutra.com/metadata','https://bruno.crm.felipedutra.com/rest/people?limit=200'])
  finally:m.CONTEXT.reset(ctx)
 def test_wrong_workspace_rejected_before_read(self):
  with self.assertRaises(ValueError):m.run({'workspace':'bruno','workspaceId':m.WORKSPACE,'action':'read'})
 def test_bruno_never_uses_school_fields(self):
  with self.assertRaisesRegex(ValueError,'tarefas nativas'):m.run({'workspace':'bruno','action':'saveFollowup'})
 def test_identity_mismatch_never_reads_collections(self):
  from io import BytesIO
  calls=[]
  def urlopen(req,timeout):
   calls.append(req.full_url);return BytesIO(json.dumps({'data':{'currentWorkspace':{'id':m.WORKSPACE}}}).encode())
  m.VERIFIED.clear();ctx=m.CONTEXT.set('bruno')
  try:
   with patch.dict(os.environ,{'TWENTY_BRUNO_AUTH_HEADER':'test'}),patch.object(m.urllib.request,'urlopen',urlopen):
    with self.assertRaisesRegex(ValueError,'workspace esperado'):m.listing('people')
   self.assertEqual(len(calls),1)
  finally:m.CONTEXT.reset(ctx)
if __name__=='__main__':unittest.main()
