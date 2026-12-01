require 'json'
require 'net/http'
Rails.logger.level = Logger::FATAL
c=Channel::Instagram.find(1)
raise 'identity mismatch' unless c.instagram_id=='17841408685519111' && c.inbox.name=='musicaocre'
token=c[:access_token]
def read_graph(route,token)
 u=URI('https://graph.instagram.com/v22.0/'+route)
 h=Net::HTTP.new(u.host,u.port);h.use_ssl=true;h.open_timeout=10;h.read_timeout=20
 q=Net::HTTP::Get.new(u);q['Authorization']='Bearer '+token
 r=h.request(q); j=JSON.parse(r.body)
 return {http:r.code.to_i,error:j['error']&.slice('code','error_subcode','type','message')} if j['error']
 {http:r.code.to_i,data:j}
end
identity=read_graph('me?fields=user_id,username,name,account_type,media_count,followers_count',token)
media=read_graph(c.instagram_id+'/media?fields=id,caption,media_type,permalink,timestamp,like_count,comments_count&limit=6',token)
until_epoch=Time.now.utc.to_i;since_epoch=until_epoch-7*24*3600
reach=read_graph(c.instagram_id+'/insights?metric=reach&period=day&metric_type=total_value&since='+since_epoch.to_s+'&until='+until_epoch.to_s,token)
# Only identifiers and selected metrics. Never return cursors containing credentials.
media[:data]&.delete('paging')
out={source:'Meta Graph Instagram v22.0',account:'musicaocre',observedAt:Time.current.iso8601,period:{since:Time.at(since_epoch).utc.iso8601,until:Time.at(until_epoch).utc.iso8601},identity:identity,media:media,reach:reach}
puts 'TRAMA_READ='+JSON.generate(out)
